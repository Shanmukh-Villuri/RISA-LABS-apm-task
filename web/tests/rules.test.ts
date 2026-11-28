/**
 * The app's rule engine (src/lib/rules.ts via src/lib/metrics.ts) must reproduce
 * the Python backtest (analysis/backtest_rules.py) verdicts week by week.
 */
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { beforeAll, afterAll, describe, expect, it } from "vitest";
import { createDb, type Db } from "../src/lib/db";
import { setupAll } from "../db/setup";
import { getCampaignMetrics, getOverview, findBottlenecks, getTotals, compareSnapshots } from "../src/lib/metrics";
import { simBasis, simulateMoves } from "../src/lib/simulate";

const expected: Record<string, Record<string, string>> = JSON.parse(readFileSync(join(__dirname, "expected_verdicts.json"), "utf8"));

let db: Db;
beforeAll(async () => {
  db = await createDb({ memory: true });
  await setupAll(db, true);
}, 240_000);
afterAll(async () => db?.close());

describe("rule engine reproduces the Python backtest", () => {
  for (const [date, verdicts] of Object.entries(expected)) {
    it(`verdicts on ${date}`, async () => {
      const rows = await getCampaignMetrics(db, date);
      for (const [cid, status] of Object.entries(verdicts)) {
        const row = rows.find((r) => r.campaign_id === cid)!;
        expect({ cid, status: row.verdict.status }).toEqual({ cid, status });
      }
    });
  }
});

describe("overview, diagnosis and simulation", () => {
  it("post-event overview uses actuals and the revised targets", async () => {
    const o = await getOverview(db, "2025-04-20");
    expect(o.phase).toBe("post_event");
    expect(o.targets?.target_version).toBe("Attendee revised plan");
    expect(o.totals.visitors).toBe(2050);
    expect(o.projection.projected_visitors).toBe(2050);
    expect(o.progress.visitors).toBeCloseTo(2050 / 2200, 5);
  });

  it("pre-event overview projects from run-rate and labels its assumptions", async () => {
    const o = await getOverview(db, "2025-03-15");
    expect(o.phase).toBe("pre_event");
    expect(o.targets?.target_version).toBe("Attendee revised plan");
    expect(o.projection.projected_registrants).toBeGreaterThan(o.totals.registrants);
    expect(o.projection.assumptions_used.join(" ")).toContain("show_rate_confirmed");
    expect(o.totals.visitors).toBe(0);
  });

  it("bottlenecks point Paid Social and Creators at the show-up stage after the event", async () => {
    const rows = await getCampaignMetrics(db, "2025-04-20");
    const b = findBottlenecks(rows, await getTotals(db, "2025-04-20"), "post_event");
    const byId = Object.fromEntries(b.map((x) => [x.campaign_id, x.stage]));
    expect(byId.C02).toMatch(/intent|visitor/i);
    expect(byId.C03).toMatch(/intent|visitor/i);
  });

  it("compareSnapshots deltas reconcile with totals", async () => {
    const c = await compareSnapshots(db, "2025-03-31", "2025-04-07");
    const sum = c.campaigns.reduce((s, r) => s + r.delta.registrants, 0);
    expect(sum).toBe(c.totals_delta.registrants);
  });

  it("moving budget from Paid Social to Referrals is net positive post-event", async () => {
    const rows = await getCampaignMetrics(db, "2025-04-20");
    const basis = simBasis(rows, "post_event", {});
    const sim = simulateMoves(basis, [{ from: "C02", to: "C05", amount_inr: 30000 }], 0.3);
    expect(sim.lines[0].lost_visitors).toBe(Math.round(30000 / (93000 / 340)));
    expect(sim.net_visitors).toBeGreaterThan(0);
  });
});
