import { AsyncLocalStorage } from "node:async_hooks";
import type { Database, Queryable } from "./database.ts";

type HookStore = { afterCommit: Array<() => void | Promise<void>> };

const hooks = new AsyncLocalStorage<HookStore>();

/**
 * Run `fn` after the current DB transaction commits. Outside a transaction,
 * runs on the next microtask so callers stay non-blocking.
 */
export function runAfterCommit(fn: () => void | Promise<void>): void {
  const store = hooks.getStore();
  if (store) {
    store.afterCommit.push(fn);
    return;
  }
  queueMicrotask(() => {
    void Promise.resolve()
      .then(fn)
      .catch((error) => console.error("[mail] after-commit hook failed", error));
  });
}

/** Wrap a database so `runAfterCommit` hooks flush only after a successful commit. */
export function withAfterCommit(db: Database): Database {
  return {
    get client() {
      return db.client;
    },
    query: (sql, params) => db.query(sql, params),
    queryOne: (sql, params) => db.queryOne(sql, params),
    execute: (sql, params) => db.execute(sql, params),
    raw: (sql) => db.raw(sql),
    close: () => db.close(),
    async transaction<T>(fn: (tx: Queryable) => Promise<T>): Promise<T> {
      const store: HookStore = { afterCommit: [] };
      const result = await hooks.run(store, () => db.transaction(fn));
      for (const hook of store.afterCommit) {
        try {
          await hook();
        } catch (error) {
          console.error("[mail] after-commit hook failed", error);
        }
      }
      return result;
    },
  };
}
