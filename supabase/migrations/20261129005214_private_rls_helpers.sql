-- Follow-up to 20261128234108_init_schema (P1F-T07). Fixes these advisor
-- findings from the dev project:
--   0029 authenticated_security_definer_function_executable:
--        public.owned_project_ids / owned_conversation_ids were reachable at
--        /rest/v1/rpc/*. They move to `private`, which PostgREST doesn't
--        expose; authenticated keeps USAGE + EXECUTE so policies still work.
--   0003 auth_rls_initplan: policies now read the JWT as
--        `((select auth.jwt()) ->> 'sub')`, evaluated once per statement.
-- No app code calls the public helpers, so they're dropped here.

-- ---------------------------------------------------------------------------
-- private schema: not in the API's exposed schemas. Only authenticated can
-- use it, and only to run the RLS helpers.
-- ---------------------------------------------------------------------------
create schema if not exists private;
revoke all on schema private from public, anon, authenticated, service_role;
grant usage on schema private to authenticated;

-- RLS helpers (the only SECURITY DEFINER functions). They return the
-- caller's own ids only, read from the JWT `sub`.
create function private.owned_project_ids()
returns setof uuid
language sql
stable
security definer
set search_path = ''
as $$
  select p.id
  from public.projects p
  where p.owner_id = ((select auth.jwt()) ->> 'sub')
$$;

create function private.owned_conversation_ids()
returns setof uuid
language sql
stable
security definer
set search_path = ''
as $$
  select c.id
  from public.conversations c
  where c.project_id in (select private.owned_project_ids())
$$;

revoke all on function private.owned_project_ids() from public, anon, authenticated, service_role;
revoke all on function private.owned_conversation_ids() from public, anon, authenticated, service_role;
grant execute on function private.owned_project_ids() to authenticated;
grant execute on function private.owned_conversation_ids() to authenticated;

-- ---------------------------------------------------------------------------
-- Policies: same rules, private helpers, initplan-friendly JWT reads.
-- ---------------------------------------------------------------------------
alter policy accounts_select_own on public.accounts
  using (clerk_user_id = ((select auth.jwt()) ->> 'sub'));

alter policy projects_select_own on public.projects
  using (owner_id = ((select auth.jwt()) ->> 'sub'));

alter policy projects_update_own on public.projects
  using (owner_id = ((select auth.jwt()) ->> 'sub'))
  with check (owner_id = ((select auth.jwt()) ->> 'sub'));

alter policy projects_delete_own on public.projects
  using (owner_id = ((select auth.jwt()) ->> 'sub'));

alter policy widget_configs_select_own on public.widget_configs
  using (project_id in (select private.owned_project_ids()));

alter policy knowledge_sources_select_own on public.knowledge_sources
  using (project_id in (select private.owned_project_ids()));

alter policy knowledge_chunks_select_own on public.knowledge_chunks
  using (project_id in (select private.owned_project_ids()));

alter policy conversations_select_own on public.conversations
  using (project_id in (select private.owned_project_ids()));

alter policy messages_select_own on public.messages
  using (conversation_id in (select private.owned_conversation_ids()));

-- ---------------------------------------------------------------------------
-- Drop the old public helpers (nothing references them now).
-- ---------------------------------------------------------------------------
drop function public.owned_conversation_ids();
drop function public.owned_project_ids();
