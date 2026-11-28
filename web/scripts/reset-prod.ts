/** Restore a clean demo state on the configured DATABASE_URL: original source data,
 *  demo plan data (tasks, initiatives, allocations, assumptions), no chat history. */
import { config } from "dotenv";
config({ path: ".env.local" });
import { readFileSync } from "node:fs";
import { createDb } from "../src/lib/db";
import { migrate } from "../db/setup";

(async () => {
  const db = await createDb();
  await migrate(db);
  await db.query("select fn_reset_source_data()");
  await db.exec(readFileSync("db/app_seed.sql", "utf8"));
  await db.exec("delete from chat_threads; delete from pending_actions; delete from audit_log;");
  const [t] = await db.query("select * from fn_funnel_totals('2025-04-20')");
  const [c] = await db.query("select (select count(*)::int from tasks) tasks, (select count(*)::int from chat_threads) threads, (select count(*)::int from audit_log) audit");
  console.log("visitors", (t as Record<string, unknown>).visitors, "spend", (t as Record<string, unknown>).spend_inr, c);
  await db.close();
})();
