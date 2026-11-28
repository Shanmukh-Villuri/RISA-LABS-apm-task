import "server-only";
import { getDb } from "./db";
import { getEvent } from "./metrics";

export { getDb };

const ISO = /^\d{4}-\d{2}-\d{2}$/;

/** Resolve the global "as of" date from the URL, clamped to the data window. */
export async function resolveAsOf(searchParams: Promise<Record<string, string | string[] | undefined>>) {
  const sp = await searchParams;
  const db = await getDb();
  const ev = await getEvent(db);
  const raw = typeof sp.asOf === "string" ? sp.asOf : undefined;
  let asOf = raw && ISO.test(raw) ? raw : ev.history_end;
  if (asOf < ev.history_start) asOf = ev.history_start;
  if (asOf > ev.history_end) asOf = ev.history_end;
  return { db, asOf, event: ev };
}
