import { describe, expect, it } from "vitest";
import { calculate } from "../src/lib/copilot/calc";
import { checkSql } from "../src/lib/copilot/sql";

describe("calculate", () => {
  it("does arithmetic with precedence, percentages and functions", () => {
    expect(calculate("274000 / 2050")).toBeCloseTo(133.66, 2);
    expect(calculate("(2200 - 2050) / 2200 * 100")).toBeCloseTo(6.818, 3);
    expect(calculate("2800 * 75%")).toBe(2100);
    expect(calculate("max(1,23) + min(4, 2) - round(2.456, 2)")).toBeCloseTo(22.54, 5);
    expect(calculate("2^10")).toBe(1024);
    expect(calculate("-5 + 3")).toBe(-2);
  });
  it("rejects unsafe or invalid input", () => {
    expect(() => calculate("process.exit()")).toThrow();
    expect(() => calculate("1/0")).toThrow(/zero/);
    expect(() => calculate("(1+2")).toThrow();
  });
});

describe("checkSql", () => {
  it("allows single read queries", () => {
    expect(checkSql("select count(*) from v_people;")).toBe("select count(*) from v_people");
    expect(checkSql("with x as (select 1) select * from x")).toContain("with");
  });
  it("blocks writes, multiple statements and admin functions", () => {
    expect(() => checkSql("delete from tasks")).toThrow();
    expect(() => checkSql("select 1; drop table tasks")).toThrow();
    expect(() => checkSql("select pg_sleep(10)")).toThrow();
    expect(() => checkSql("select * from v_people -- comment")).toThrow();
    expect(() => checkSql("with x as (delete from tasks returning *) select * from x")).toThrow();
  });
  it("does not trip on keywords inside string literals", () => {
    expect(checkSql("select * from v_lead_interactions where event_type = 'update'")).toContain("'update'");
  });
});
