/**
 * Migrate + seed.
 *   npx tsx db/setup.ts                 # uses DATABASE_URL (Supabase) or local PGlite
 *   npx tsx db/setup.ts --reseed        # wipe source + app data and reload originals
 *
 * Exported pieces are reused by the tests (in-memory PGlite).
 */
import { readFileSync, readdirSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import type { Db } from "../src/lib/db";

const HERE = dirname(fileURLToPath(import.meta.url));
export const SOURCE_TABLES = [
  "src_event", "src_targets", "src_campaigns", "src_campaign_daily", "src_people",
  "src_lead_interactions", "src_registrations", "src_registration_history", "src_checkins",
] as const;

export async function migrate(db: Db) {
  const dir = join(HERE, "migrations");
  for (const f of readdirSync(dir).filter((f) => f.endsWith(".sql")).sort()) {
    await db.exec(readFileSync(join(dir, f), "utf8"));
    console.log(`  migrated ${f}`);
  }
}

type Seed = { columns: string[]; rows: unknown[][] };

async function insertRows(db: Db, table: string, seed: Seed) {
  const cols = seed.columns;
  const batch = Math.max(1, Math.floor(30000 / cols.length));
  for (let i = 0; i < seed.rows.length; i += batch) {
    const chunk = seed.rows.slice(i, i + batch);
    const params: unknown[] = [];
    const tuples = chunk.map((r) => {
      const ph = r.map((v) => {
        params.push(v);
        return `$${params.length}`;
      });
      return `(${ph.join(",")})`;
    });
    await db.query(`insert into ${table} (${cols.join(",")}) values ${tuples.join(",")}`, params);
  }
}

/** Load the original workbook rows into src_* and the pristine orig_* copies. */
export async function seedSource(db: Db, force = false) {
  const [{ n }] = await db.query<{ n: number }>("select count(*)::int n from src_people");
  if (n > 0 && !force) {
    console.log("  source data already present — skipping (use --reseed to reload)");
    return;
  }
  for (const t of [...SOURCE_TABLES].reverse()) {
    await db.exec(`delete from ${t}; delete from ${t.replace("src_", "orig_")};`);
  }
  for (const t of SOURCE_TABLES) {
    const seed: Seed = JSON.parse(readFileSync(join(HERE, "seed", `${t}.json`), "utf8"));
    await insertRows(db, t, seed);
    await db.exec(`insert into ${t.replace("src_", "orig_")} select * from ${t};`);
    console.log(`  seeded ${t} (${seed.rows.length} rows)`);
  }
}

/** App-owned demo data (team, budgets, assumptions, initiatives, tasks). */
export async function seedApp(db: Db, force = false) {
  const [{ n }] = await db.query<{ n: number }>("select count(*)::int n from assumptions");
  if (n > 0 && !force) {
    console.log("  app data already present — skipping");
    return;
  }
  await db.exec(readFileSync(join(HERE, "app_seed.sql"), "utf8"));
  console.log("  seeded app data");
}

export async function setupAll(db: Db, force = false) {
  await migrate(db);
  await seedSource(db, force);
  await seedApp(db, force);
}

// ------------------------------------------------------------------- CLI
const isMain = process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1];
if (isMain) {
  (async () => {
    await import("dotenv/config");
    const { createDb } = await import("../src/lib/db");
    const db = await createDb();
    const force = process.argv.includes("--reseed");
    console.log(`Setting up database (${process.env.DATABASE_URL ? "Postgres" : "local PGlite"})${force ? " with reseed" : ""}`);
    await setupAll(db, force);
    await db.close();
    console.log("done");
  })().catch((e) => {
    console.error(e);
    process.exit(1);
  });
}
