import { describe, expect, it } from "vitest";
import { extractFigures, verifyGrounding } from "../src/lib/copilot/grounding";

describe("grounding verifier", () => {
  const tool = { visitors: 2050, goal: 2200, spend_inr: 274000, show_rate: 0.6875, cpv: 337.1, rows: [{ name: "Paid Social", visitors: 340 }] };

  it("accepts figures that come from tool results, with rounding and formatting", () => {
    const r = verifyGrounding("We reached **2,050** visitors vs a goal of 2,200 on ₹2,74,000 (₹2.74L) spend; show rate 68.8%, Creator Partners ₹337.1/visitor, Paid Social 340.", [tool]);
    expect(r.unverified).toEqual([]);
    expect(r.checked).toBeGreaterThanOrEqual(6);
  });

  it("flags invented figures", () => {
    const r = verifyGrounding("Paid Social (C02): 928 visitors at ₹219 per visitor.", [tool]);
    expect(r.unverified).toEqual(expect.arrayContaining(["928", "₹219"]));
  });

  it("ignores dates, ids, years and small counts", () => {
    const f = extractFigures("As of 2025-04-20 (12 April 2025), campaign C02 and task #11 for T04 — top 3 campaigns over 2 days, week 6.");
    expect(f).toEqual([]);
  });

  it("allows numbers computed by the calculator tool", () => {
    const r = verifyGrounding("We missed the goal by 150 visitors (6.8%).", [tool, { expression: "2200-2050", result: 150 }, { result: 6.818 }]);
    expect(r.unverified).toEqual([]);
  });
});
