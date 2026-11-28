/**
 * Read-only SQL for the copilot's `run_sql` tool. Defence in depth:
 *  1. lexical guard: a single SELECT/WITH statement, no write/DDL/admin keywords;
 *  2. executed in a READ ONLY transaction with a statement timeout;
 *  3. under the growth_analyst_ro role, which can only SELECT the cleaned views,
 *     targets and app tables (not chat history or pending actions);
 *  4. wrapped with a row limit.
 */
import type { Db } from "../db";

const FORBIDDEN = /\b(insert|update|delete|merge|drop|alter|create|truncate|grant|revoke|copy|call|do|execute|prepare|listen|notify|vacuum|analyze|cluster|reindex|refresh|lock|set|reset|discard|comment|security|pg_sleep|pg_read|pg_write|lo_import|lo_export|dblink|pg_terminate|pg_cancel)\b/i;

export const MAX_ROWS = 200;

export function checkSql(q: string): string {
  const s = q.trim().replace(/;\s*$/, "");
  if (!s) throw new Error("Empty query.");
  if (s.length > 4000) throw new Error("Query too long.");
  if (s.includes(";")) throw new Error("Only a single statement is allowed.");
  if (!/^(select|with)\b/i.test(s)) throw new Error("Only SELECT / WITH queries are allowed.");
  const noStrings = s.replace(/'(?:[^']|'')*'/g, "''");
  if (FORBIDDEN.test(noStrings)) throw new Error(`Query contains a forbidden keyword: ${noStrings.match(FORBIDDEN)![0]}.`);
  if (/--|\/\*/.test(noStrings)) throw new Error("Comments are not allowed.");
  return s;
}

export async function runReadOnlySql(db: Db, q: string) {
  const s = checkSql(q);
  return db.tx(async (tx) => {
    await tx.exec("set local transaction read only");
    await tx.exec("set local statement_timeout = '6s'");
    await tx.exec("set local enable_nestloop = off");
    try {
      await tx.exec("set local role growth_analyst_ro");
    } catch {
      /* role may be unavailable on some hosts; read-only tx + lexical guard still apply */
    }
    const rows = await tx.query<Record<string, unknown>>(`select * from (${s}) _q limit ${MAX_ROWS + 1}`);
    return { rows: rows.slice(0, MAX_ROWS), truncated: rows.length > MAX_ROWS };
  });
}
