/**
 * Thin database adapter.
 *  - Production: Supabase Postgres via `postgres` (transaction pooler, no prepared statements).
 *  - Local tests / offline dev: PGlite (Postgres compiled to WASM), same SQL.
 *
 * Type parsing is aligned across both drivers:
 *  int8/numeric -> number, date/timestamp -> ISO-like strings (IST wall-clock, no tz shift).
 */
import postgres from "postgres";

export type Row = Record<string, unknown>;

export interface Db {
  query<T = Row>(sql: string, params?: unknown[]): Promise<T[]>;
  /** Run several statements (no params) — used for migrations. */
  exec(sql: string): Promise<void>;
  tx<T>(fn: (db: Db) => Promise<T>): Promise<T>;
  close(): Promise<void>;
}

const toNum = (v: string | null) => (v === null ? null : Number(v));
const asText = (v: string | null) => v;
// timestamps come back as "2025-04-12 10:00:00" -> normalise to "2025-04-12T10:00:00"
const tsText = (v: string | null) => (v === null ? null : v.replace(" ", "T"));

// ---------------------------------------------------------------- postgres.js
function makePostgres(url: string): Db {
  // Supabase transaction pooler (port 6543) multiplexes many clients, which suits
  // serverless — but it cannot handle *pipelined* queries on one connection.
  // postgres.js pipelines only when every connection is busy, so we cap the
  // number of in-flight queries at the pool size: there is always an idle
  // connection and nothing is ever pipelined.
  const MAX = Number(process.env.DB_POOL_MAX ?? 4);
  const sql = postgres(url, {
    prepare: false, // required by the transaction pooler
    max_pipeline: 1, // never pipeline: the transaction pooler can hang on pipelined queries
    max: MAX,
    idle_timeout: 10,
    max_lifetime: 300,
    connect_timeout: 15,
    onnotice: () => {},
    types: {
      int8: { to: 20, from: [20], serialize: (x: number) => String(x), parse: toNum },
      numeric: { to: 1700, from: [1700], serialize: (x: number) => String(x), parse: toNum },
      date: { to: 1082, from: [1082], serialize: (x: string) => x, parse: asText },
      timestamp: { to: 1114, from: [1114], serialize: (x: string) => x, parse: tsText },
    },
  });

  let active = 0;
  const waiting: (() => void)[] = [];
  async function withPermit<T>(fn: () => Promise<T>): Promise<T> {
    if (active >= MAX) await new Promise<void>((r) => waiting.push(r));
    active++;
    try {
      return await fn();
    } finally {
      active--;
      waiting.shift()?.();
    }
  }

  type Exec = { unsafe: (q: string, p?: never[]) => Promise<unknown> };
  const wrap = (exec: Exec, gated: boolean): Omit<Db, "tx" | "close"> => {
    const g = <T>(fn: () => Promise<T>) => (gated ? withPermit(fn) : fn());
    return {
      query: <T>(q: string, params: unknown[] = []) => g(async () => (await exec.unsafe(q, params as never[])) as unknown as T[]),
      exec: (q: string) => g(async () => { await exec.unsafe(q); }),
    };
  };
  const base = wrap(sql as unknown as Exec, true);
  return {
    ...base,
    // A transaction holds one permit (its reserved connection); queries inside run sequentially on it.
    tx: <T>(fn: (db: Db) => Promise<T>) =>
      withPermit(async () =>
        (await sql.begin(async (t) => {
          const inner = wrap(t as unknown as Exec, false);
          return fn({ ...inner, tx: (f) => f({ ...inner } as Db), close: async () => {} } as Db);
        })) as T),
    close: () => sql.end({ timeout: 5 }),
  };
}

// --------------------------------------------------------------------- PGlite
async function makePglite(dataDir?: string): Promise<Db> {
  const { PGlite, types } = await import("@electric-sql/pglite");
  const pg = new PGlite({
    dataDir,
    parsers: {
      [types.INT8]: toNum,
      [types.NUMERIC]: toNum,
      [types.DATE]: asText,
      [types.TIMESTAMP]: tsText,
    },
  });
  type Q = { query: (q: string, p?: unknown[]) => Promise<{ rows: unknown[] }>; exec: (q: string) => Promise<unknown> };
  const wrap = (c: Q): Omit<Db, "tx" | "close"> => ({
    query: async <T>(q: string, params: unknown[] = []) => (await c.query(q, params)).rows as T[],
    exec: async (q: string) => {
      await c.exec(q);
    },
  });
  const base = wrap(pg as unknown as Q);
  return {
    ...base,
    tx: (fn) =>
      pg.transaction(async (t) => {
        const inner = wrap(t as unknown as Q);
        return fn({ ...inner, tx: (f) => f({ ...inner } as Db), close: async () => {} } as Db);
      }) as never,
    close: () => pg.close(),
  };
}

// ------------------------------------------------------------------ factory
export async function createDb(opts?: { url?: string; pgliteDir?: string; memory?: boolean }): Promise<Db> {
  if (opts?.memory) return makePglite();
  if (opts?.pgliteDir) return makePglite(opts.pgliteDir);
  const url = opts?.url ?? process.env.DATABASE_URL;
  if (url) return makePostgres(url);
  // Offline fallback for local development without Supabase.
  return makePglite(process.env.PGLITE_DIR ?? "../.local-db");
}

// Singleton for the Next.js server runtime.
const g = globalThis as unknown as { __growthDb?: Promise<Db> };
export function getDb(): Promise<Db> {
  if (!g.__growthDb) g.__growthDb = createDb();
  return g.__growthDb;
}
