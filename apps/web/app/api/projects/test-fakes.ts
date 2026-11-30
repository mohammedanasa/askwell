// Test helpers for the project route tests: a chainable supabase-js query
// fake. Every builder method is recorded and returns the builder; awaiting it
// resolves to the next queued result. Not a route; only imported by tests.

export type Result = { data: unknown; error: unknown };

export type Call = { client: string; method: string; args: unknown[] };

const METHODS = [
  "from",
  "rpc",
  "select",
  "insert",
  "update",
  "delete",
  "eq",
  "order",
  "single",
  "maybeSingle",
] as const;

export function fakeClient(client: string, log: Call[], next: () => Result) {
  const builder: Record<string, unknown> = {};
  for (const method of METHODS) {
    builder[method] = (...args: unknown[]) => {
      log.push({ client, method, args });
      return builder;
    };
  }
  builder.then = (ok: (v: Result) => unknown, fail: (e: unknown) => unknown) =>
    Promise.resolve().then(next).then(ok, fail);
  return builder;
}

/** A FIFO of results; an empty queue resolves to `{ data: null, error: null }`. */
export function resultQueue() {
  const queue: Result[] = [];
  return {
    push: (...results: Result[]) => queue.push(...results),
    next: (): Result => queue.shift() ?? { data: null, error: null },
    clear: () => {
      queue.length = 0;
    },
  };
}
