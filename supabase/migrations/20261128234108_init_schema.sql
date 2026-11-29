-- Phase 1 schema (project.md §7, §9): tables, RLS, grants, RLS helpers,
-- and the limit/chat functions. No Storage bucket (Phase 3), no
-- owner_activity (Phase 4).
--
-- Custom errors (SQLSTATE → message → ApiError code):
--   AW001  plan_limit  → plan_limit  (create_project, reserve_knowledge_source)
--   AW002  not_found   → not_found   (any function given a missing/foreign row)

create extension if not exists vector with schema extensions;

-- ---------------------------------------------------------------------------
-- Default privileges: future tables, sequences and functions created by this
-- role in public grant nothing to the API roles unless a migration says so.
-- (Supabase grants anon/authenticated everything by default.)
-- ---------------------------------------------------------------------------
alter default privileges in schema public revoke all on tables from anon, authenticated;
alter default privileges in schema public revoke all on sequences from anon, authenticated;
alter default privileges in schema public revoke all on functions from anon, authenticated;
-- EXECUTE to PUBLIC is a global default; it can only be revoked globally.
alter default privileges revoke execute on functions from public;

-- ---------------------------------------------------------------------------
-- Tables
-- ---------------------------------------------------------------------------
create table public.accounts (
  clerk_user_id text primary key,
  plan text not null default 'free' check (plan in ('free', 'pro')),
  created_at timestamptz not null default now()
);

create table public.projects (
  id uuid primary key default gen_random_uuid(),
  owner_id text not null references public.accounts (clerk_user_id) on delete cascade,
  name text not null check (char_length(name) <= 100 and btrim(name) <> ''),
  public_key text not null unique check (public_key ~ '^pk_[A-Za-z0-9_-]{8,128}$'),
  messages_used integer not null default 0 check (messages_used >= 0),
  period_start timestamptz not null default date_trunc('month', now(), 'UTC'),
  created_at timestamptz not null default now()
);

create table public.widget_configs (
  project_id uuid primary key references public.projects (id) on delete cascade,
  button_color text not null default '#000000' check (button_color ~ '^#[0-9a-fA-F]{6}$'),
  position text not null default 'bottom-right'
    check (position in ('bottom-right', 'bottom-left', 'top-right', 'top-left')),
  label text not null default 'Chat with us' check (char_length(label) <= 40 and btrim(label) <> ''),
  animation text not null default 'fade' check (animation in ('fade', 'slide', 'scale')),
  header_text text not null default 'How can we help?'
    check (char_length(header_text) <= 60 and btrim(header_text) <> ''),
  show_badge boolean not null default true
);

create table public.knowledge_sources (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects (id) on delete cascade,
  title text not null check (char_length(title) <= 200 and btrim(title) <> ''),
  type text not null check (type in ('text', 'pdf', 'md', 'txt')),
  storage_key text,
  status text not null check (status in ('uploading', 'processing', 'ready', 'failed')),
  created_at timestamptz not null default now(),
  -- Pasted text has no file; every file type has one.
  constraint knowledge_sources_storage_key_matches_type check ((type = 'text') = (storage_key is null)),
  -- Target for knowledge_chunks' composite FK.
  constraint knowledge_sources_id_project_id_key unique (id, project_id)
);

create table public.knowledge_chunks (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects (id) on delete cascade,
  source_id uuid not null,
  content text not null,
  embedding extensions.vector(1536) not null,
  -- A chunk's project is always its source's project.
  constraint knowledge_chunks_source_fkey foreign key (source_id, project_id)
    references public.knowledge_sources (id, project_id) on delete cascade
);

create table public.conversations (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects (id) on delete cascade,
  visitor_id text not null check (char_length(visitor_id) between 1 and 128),
  created_at timestamptz not null default now()
);

create table public.messages (
  id uuid primary key default gen_random_uuid(),
  conversation_id uuid not null references public.conversations (id) on delete cascade,
  role text not null check (role in ('visitor', 'bot')),
  body text not null,
  created_at timestamptz not null default now(),
  -- Visitor messages: MAX_MESSAGE_CHARS (1,000). Bot replies: a generous cap.
  constraint messages_body_length check (
    char_length(body) >= 1
    and char_length(body) <= case when role = 'visitor' then 1000 else 20000 end
  )
);

-- ---------------------------------------------------------------------------
-- Indexes (every FK column, plus the access paths in §6.6–6.7)
-- ---------------------------------------------------------------------------
create index projects_owner_id_idx on public.projects (owner_id);
create index knowledge_sources_project_id_idx on public.knowledge_sources (project_id);
create index knowledge_chunks_project_id_idx on public.knowledge_chunks (project_id);
create index knowledge_chunks_source_id_project_id_idx on public.knowledge_chunks (source_id, project_id);
create index knowledge_chunks_embedding_idx on public.knowledge_chunks
  using hnsw (embedding extensions.vector_cosine_ops);
create index conversations_project_id_created_at_idx on public.conversations (project_id, created_at desc);
create index messages_conversation_id_created_at_idx on public.messages (conversation_id, created_at);

-- ---------------------------------------------------------------------------
-- RLS helpers (the only SECURITY DEFINER functions). They return the
-- caller's own ids only, read from the JWT `sub`.
-- ---------------------------------------------------------------------------
create function public.owned_project_ids()
returns setof uuid
language sql
stable
security definer
set search_path = ''
as $$
  select p.id
  from public.projects p
  where p.owner_id = (select auth.jwt() ->> 'sub')
$$;

create function public.owned_conversation_ids()
returns setof uuid
language sql
stable
security definer
set search_path = ''
as $$
  select c.id
  from public.conversations c
  where c.project_id in (select public.owned_project_ids())
$$;

-- ---------------------------------------------------------------------------
-- Row level security
-- ---------------------------------------------------------------------------
alter table public.accounts enable row level security;
alter table public.projects enable row level security;
alter table public.widget_configs enable row level security;
alter table public.knowledge_sources enable row level security;
alter table public.knowledge_chunks enable row level security;
alter table public.conversations enable row level security;
alter table public.messages enable row level security;

create policy accounts_select_own on public.accounts
  for select to authenticated
  using (clerk_user_id = (select auth.jwt() ->> 'sub'));

create policy projects_select_own on public.projects
  for select to authenticated
  using (owner_id = (select auth.jwt() ->> 'sub'));

create policy projects_update_own on public.projects
  for update to authenticated
  using (owner_id = (select auth.jwt() ->> 'sub'))
  with check (owner_id = (select auth.jwt() ->> 'sub'));

create policy projects_delete_own on public.projects
  for delete to authenticated
  using (owner_id = (select auth.jwt() ->> 'sub'));

create policy widget_configs_select_own on public.widget_configs
  for select to authenticated
  using (project_id in (select public.owned_project_ids()));

create policy knowledge_sources_select_own on public.knowledge_sources
  for select to authenticated
  using (project_id in (select public.owned_project_ids()));

create policy knowledge_chunks_select_own on public.knowledge_chunks
  for select to authenticated
  using (project_id in (select public.owned_project_ids()));

create policy conversations_select_own on public.conversations
  for select to authenticated
  using (project_id in (select public.owned_project_ids()));

create policy messages_select_own on public.messages
  for select to authenticated
  using (conversation_id in (select public.owned_conversation_ids()));

-- ---------------------------------------------------------------------------
-- Table grants (§7 role table)
-- ---------------------------------------------------------------------------
revoke all on all tables in schema public from anon, authenticated, public;
revoke all on all sequences in schema public from anon, authenticated, public;

grant select on
  public.accounts,
  public.projects,
  public.widget_configs,
  public.knowledge_sources,
  public.knowledge_chunks,
  public.conversations,
  public.messages
to authenticated;
grant update (name) on public.projects to authenticated;
grant delete on public.projects to authenticated;

grant select, insert, update, delete on all tables in schema public to service_role;
revoke truncate on all tables in schema public from anon, authenticated, service_role;

-- ---------------------------------------------------------------------------
-- Limit and chat functions: SECURITY INVOKER, service_role only.
-- ---------------------------------------------------------------------------

-- Creates a project and its default widget config, refusing at the plan limit.
-- Locks the owner's account row so concurrent calls can't both pass the count.
create function public.create_project(
  p_owner_id text,
  p_name text,
  p_public_key text,
  p_max_projects integer
)
returns public.projects
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_count integer;
  v_project public.projects;
begin
  perform 1 from public.accounts a where a.clerk_user_id = p_owner_id for update;
  if not found then
    raise exception 'not_found' using errcode = 'AW002', detail = 'account';
  end if;

  select count(*) into v_count from public.projects p where p.owner_id = p_owner_id;
  if v_count >= p_max_projects then
    raise exception 'plan_limit' using errcode = 'AW001', detail = 'projects';
  end if;

  insert into public.projects (owner_id, name, public_key)
  values (p_owner_id, p_name, p_public_key)
  returning * into v_project;

  insert into public.widget_configs (project_id) values (v_project.id);

  return v_project;
end;
$$;

-- Reserves a knowledge source, refusing at the plan limit. Files start as
-- `uploading` (p_storage_key set); pasted text omits it and starts as `processing`.
-- `uploading` rows older than 2 hours are reclaimed (deleted) first and don't count.
create function public.reserve_knowledge_source(
  p_project_id uuid,
  p_title text,
  p_type text,
  p_max_sources integer,
  p_storage_key text default null
)
returns public.knowledge_sources
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_count integer;
  v_source public.knowledge_sources;
begin
  perform 1 from public.projects p where p.id = p_project_id for update;
  if not found then
    raise exception 'not_found' using errcode = 'AW002', detail = 'project';
  end if;

  delete from public.knowledge_sources s
  where s.project_id = p_project_id
    and s.status = 'uploading'
    and s.created_at < now() - interval '2 hours';

  select count(*) into v_count from public.knowledge_sources s where s.project_id = p_project_id;
  if v_count >= p_max_sources then
    raise exception 'plan_limit' using errcode = 'AW001', detail = 'knowledge_sources';
  end if;

  insert into public.knowledge_sources (project_id, title, type, storage_key, status)
  values (
    p_project_id,
    p_title,
    p_type,
    p_storage_key,
    case when p_storage_key is null then 'processing' else 'uploading' end
  )
  returning * into v_source;

  return v_source;
end;
$$;

-- Counts one message. A single UPDATE resets the count when the period is
-- before this month (UTC) and only increments below the limit.
create function public.consume_message(p_project_id uuid, p_limit integer)
returns table (allowed boolean, messages_used integer)
language plpgsql
security invoker
set search_path = ''
as $$
#variable_conflict use_column
declare
  v_month timestamptz := date_trunc('month', now(), 'UTC');
  v_used integer;
begin
  update public.projects p
  set
    messages_used = case when p.period_start < v_month then 1 else p.messages_used + 1 end,
    period_start = case when p.period_start < v_month then v_month else p.period_start end
  where p.id = p_project_id
    and p_limit > 0
    and (p.period_start < v_month or p.messages_used < p_limit)
  returning p.messages_used into v_used;

  if found then
    return query select true, v_used;
    return;
  end if;

  select p.messages_used into v_used from public.projects p where p.id = p_project_id;
  if not found then
    raise exception 'not_found' using errcode = 'AW002', detail = 'project';
  end if;

  return query select false, v_used;
end;
$$;

-- Saves a visitor message and the bot reply. Creates the conversation when
-- p_conversation_id is null or omitted (the first turn); refuses one that isn't this project's and this visitor's.
create function public.save_chat_turn(
  p_project_id uuid,
  p_visitor_id text,
  p_visitor_body text,
  p_bot_body text,
  p_conversation_id uuid default null
)
returns uuid
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_conversation_id uuid := p_conversation_id;
begin
  if v_conversation_id is null then
    perform 1 from public.projects p where p.id = p_project_id;
    if not found then
      raise exception 'not_found' using errcode = 'AW002', detail = 'project';
    end if;

    insert into public.conversations (project_id, visitor_id)
    values (p_project_id, p_visitor_id)
    returning id into v_conversation_id;
  else
    perform 1 from public.conversations c
    where c.id = v_conversation_id
      and c.project_id = p_project_id
      and c.visitor_id = p_visitor_id;
    if not found then
      raise exception 'not_found' using errcode = 'AW002', detail = 'conversation';
    end if;
  end if;

  -- clock_timestamp() so the bot reply always sorts after the visitor message.
  insert into public.messages (conversation_id, role, body, created_at)
  values (v_conversation_id, 'visitor', p_visitor_body, clock_timestamp());
  insert into public.messages (conversation_id, role, body, created_at)
  values (v_conversation_id, 'bot', p_bot_body, clock_timestamp());

  return v_conversation_id;
end;
$$;

-- Top matching chunks of this project's `ready` sources, closest first.
-- The HNSW index is global, so a plain scan would take the top ef_search
-- candidates across all projects and then filter, starving a project whose
-- chunks aren't in that set. Iterative scans keep reading the index until
-- the filtered limit is met; relaxed_order may return slightly out of
-- order, so the outer query re-sorts (materialized CTE + `distance + 0`, per
-- the pgvector README, so the planner can't skip that sort).
create function public.match_chunks(
  p_project_id uuid,
  p_query_embedding extensions.vector(1536),
  p_match_count integer
)
returns table (id uuid, source_id uuid, content text, similarity double precision)
language sql
stable
security invoker
set search_path = ''
set hnsw.iterative_scan = 'relaxed_order'
as $$
  with m as materialized (
    select
      c.id,
      c.source_id,
      c.content,
      c.embedding operator(extensions.<=>) p_query_embedding as distance
    from public.knowledge_chunks c
    join public.knowledge_sources s on s.id = c.source_id and s.project_id = c.project_id
    where c.project_id = p_project_id
      and s.status = 'ready'
    order by c.embedding operator(extensions.<=>) p_query_embedding
    limit least(greatest(p_match_count, 0), 50)
  )
  select m.id, m.source_id, m.content, 1 - m.distance as similarity
  from m
  order by m.distance + 0
$$;

-- ---------------------------------------------------------------------------
-- Function grants
-- ---------------------------------------------------------------------------
revoke all on function public.owned_project_ids() from public, anon, authenticated, service_role;
revoke all on function public.owned_conversation_ids() from public, anon, authenticated, service_role;
grant execute on function public.owned_project_ids() to authenticated;
grant execute on function public.owned_conversation_ids() to authenticated;

revoke all on function public.create_project(text, text, text, integer) from public, anon, authenticated;
revoke all on function public.reserve_knowledge_source(uuid, text, text, integer, text) from public, anon, authenticated;
revoke all on function public.consume_message(uuid, integer) from public, anon, authenticated;
revoke all on function public.save_chat_turn(uuid, text, text, text, uuid) from public, anon, authenticated;
revoke all on function public.match_chunks(uuid, extensions.vector, integer) from public, anon, authenticated;

grant execute on function public.create_project(text, text, text, integer) to service_role;
grant execute on function public.reserve_knowledge_source(uuid, text, text, integer, text) to service_role;
grant execute on function public.consume_message(uuid, integer) to service_role;
grant execute on function public.save_chat_turn(uuid, text, text, text, uuid) to service_role;
grant execute on function public.match_chunks(uuid, extensions.vector, integer) to service_role;
