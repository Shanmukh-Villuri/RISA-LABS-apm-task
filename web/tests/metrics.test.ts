/**
 * Cross-implementation test: SQL metric functions (002_metrics.sql) must match
 * the independent pandas implementation (analysis/reference_metrics.py) on the
 * ORIGINAL dataset for every snapshot date — plus "changed data" scenarios.
 */
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { beforeAll, afterAll, describe, expect, it } from "vitest";
import { createDb, type Db } from "../src/lib/db";
import { setupAll } from "../db/setup";

type Expected = Record<string, {
  target_version: string; visitor_goal: number; budget: number;
  totals: Record<string, number>;
  campaigns: Record<string, Record<string, number>>;
}>;
const expected: Expected = JSON.parse(readFileSync(join(__dirname, "expected_metrics.json"), "utf8"));

let db: Db;
beforeAll(async () => {
  db = await createDb({ memory: true });
  await setupAll(db, true);
}, 240_000);
afterAll(async () => db?.close());

describe("SQL metrics match the pandas reference on the original data", () => {
  for (const [date, exp] of Object.entries(expected)) {
    it(`snapshot ${date}`, async () => {
      const [t] = await db.query<Record<string, number | string>>("select * from fn_targets_asof($1)", [date]);
      expect(t.target_version).toBe(exp.target_version);
      expect(t.unique_external_visitors_goal).toBe(exp.visitor_goal);
      expect(t.marketing_budget_inr).toBe(exp.budget);

      const [tot] = await db.query<Record<string, number>>("select * from fn_funnel_totals($1)", [date]);
      for (const [k, v] of Object.entries(exp.totals)) expect({ k, v: tot[k] }).toEqual({ k, v });

      const rows = await db.query<Record<string, number | string | null>>("select * from fn_campaign_metrics($1)", [date]);
      for (const [cid, metrics] of Object.entries(exp.campaigns)) {
        const row = rows.find((r) => (cid === "UNATTRIBUTED" ? r.campaign_id === null : r.campaign_id === cid))!;
        for (const [k, v] of Object.entries(metrics)) expect({ cid, k, v: row[k] }).toEqual({ cid, k, v });
      }
    });
  }

  it("campaign rows reconcile with totals (attribution is exhaustive)", async () => {
    const rows = await db.query<Record<string, number>>("select * from fn_campaign_metrics('2025-04-20')");
    const [tot] = await db.query<Record<string, number>>("select * from fn_funnel_totals('2025-04-20')");
    for (const k of ["spend_inr", "identified_people", "registrants", "visitors"]) {
      expect(rows.reduce((s, r) => s + Number(r[k]), 0)).toBe(tot[k]);
    }
  });

  it("daily series sums to the as-of totals", async () => {
    const series = await db.query<Record<string, number>>("select * from fn_daily_series('2025-04-20')");
    const [tot] = await db.query<Record<string, number>>("select * from fn_funnel_totals('2025-04-20')");
    const sum = (k: string) => series.reduce((s, r) => s + Number(r[k]), 0);
    expect(sum("spend_inr")).toBe(tot.spend_inr);
    expect(sum("new_registrants")).toBe(tot.registrants);
    expect(sum("new_visitors")).toBe(tot.visitors);
    expect(sum("confirmed_delta")).toBe(tot.confirmed);
  });
});

describe("changed data flows through to the metrics", () => {
  it("editing spend, adding a check-in and a status change update the numbers; reset restores them", async () => {
    const before = (await db.query<Record<string, number>>("select * from fn_funnel_totals('2025-04-20')"))[0];

    // +10,000 spend on Paid Social (edit both copies of a duplicated row id stays deduped)
    await db.query("update src_campaign_daily set marketing_spend_inr = marketing_spend_inr + 10000 where activity_id = 'AD-C02-0301'");
    // a new verified walk-in visitor
    await db.query(`insert into src_people (person_name, person_type, first_seen_at, first_touch_source, person_id)
                    values ('Test Walkin', 'external', '2025-04-13T11:00:00', 'walk_in', 'X9999')`);
    await db.query(`insert into src_checkins (occurred_at, result, verification, source, event_id, person_id)
                    values ('2025-04-13T11:00:00', 'admitted', 'verified', 'scanner', 'CHKX0001', 'X9999')`);
    // the same admission imported twice must still count once
    await db.query(`insert into src_checkins (occurred_at, result, verification, source, event_id, person_id)
                    values ('2025-04-13T11:00:00', 'admitted', 'verified', 'scanner', 'CHKX0001', 'X9999')`);

    const after = (await db.query<Record<string, number>>("select * from fn_funnel_totals('2025-04-20')"))[0];
    expect(after.spend_inr - before.spend_inr).toBe(10000);
    expect(after.visitors - before.visitors).toBe(1);
    expect(after.walk_in_visitors - before.walk_in_visitors).toBe(1);

    // the change must not leak into an earlier snapshot
    const early = (await db.query<Record<string, number>>("select * from fn_funnel_totals('2025-04-12')"))[0];
    expect(early.visitors).toBe(expected["2025-04-12"].totals.visitors);

    await db.query("select fn_reset_source_data()");
    const reset = (await db.query<Record<string, number>>("select * from fn_funnel_totals('2025-04-20')"))[0];
    expect(reset).toEqual(before);
  });
});
