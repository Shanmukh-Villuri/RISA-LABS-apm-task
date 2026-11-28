import { getDb } from "@/lib/db";

export const dynamic = "force-dynamic";

export async function GET() {
  const t0 = Date.now();
  const db = await getDb();
  const t1 = Date.now();
  const [r] = await db.query<{ now: string; people: number }>("select now()::text now, (select count(*) from src_people)::int people");
  return Response.json({ ok: true, driver: process.env.DATABASE_URL ? "postgres" : "pglite", connect_ms: t1 - t0, query_ms: Date.now() - t1, ...r });
}
