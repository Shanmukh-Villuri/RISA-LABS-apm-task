/**
 * Scale / Fix / Stop decision rules — the same logic as analysis/backtest_rules.py,
 * with thresholds read from the `assumptions` table so the team can tune them.
 *
 *   LEARNING  fewer registrants than the minimum sample -> no verdict yet
 *   STOP      two or more red flags
 *   FIX       exactly one red flag
 *   SCALE     no flags, high-intent share and cost per high-intent both at "scale" level
 *   WATCH     everything else
 */
export type VerdictStatus = "SCALE" | "WATCH" | "FIX" | "STOP" | "LEARNING" | "N/A";

export interface Verdict {
  status: VerdictStatus;
  flags: string[];
  reasons: string[];
}

interface RuleInput {
  registrants: number;
  spend_inr: number;
  high_intent_share: number | null;
  cost_per_high_intent: number | null;
  optout_rate: number | null;
  drop_rate: number | null;
  show_rate: number | null;
  cost_per_visitor: number | null;
}

const pct = (v: number) => `${(v * 100).toFixed(1)}%`;
const inr = (v: number) => `₹${Math.round(v).toLocaleString("en-IN")}`;

export function evaluateCampaign(m: RuleInput, a: Record<string, number>, phase: "pre_event" | "event_live" | "post_event"): Verdict {
  const t = {
    minSample: a.rule_min_sample_registrants ?? 100,
    minHi: a.rule_min_high_intent_share ?? 0.35,
    scaleHi: a.rule_scale_high_intent_share ?? 0.55,
    maxCphi: a.rule_max_cost_per_high_intent ?? 300,
    scaleCphi: a.rule_scale_cost_per_high_intent ?? 150,
    maxOpt: a.rule_max_optout_rate ?? 0.06,
    maxDrop: a.rule_max_drop_rate ?? 0.1,
    minShow: a.rule_min_show_rate ?? 0.65,
    maxCpv: a.rule_max_cost_per_visitor ?? 150,
  };
  if (Number(m.registrants) < t.minSample) {
    return {
      status: "LEARNING",
      flags: [],
      reasons: [`Only ${m.registrants} registrants (< ${t.minSample} minimum sample) — too early to judge.`],
    };
  }
  const flags: string[] = [];
  const reasons: string[] = [];
  if (m.high_intent_share !== null && m.high_intent_share < t.minHi) {
    flags.push("low intent");
    reasons.push(`High-intent share ${pct(m.high_intent_share)} < ${pct(t.minHi)}.`);
  }
  if (m.cost_per_high_intent !== null && m.cost_per_high_intent > t.maxCphi) {
    flags.push("cost per high-intent");
    reasons.push(`Spend per high-intent person ${inr(m.cost_per_high_intent)} > ${inr(t.maxCphi)}.`);
  }
  if (m.optout_rate !== null && m.optout_rate > t.maxOpt) {
    flags.push("opt-outs");
    reasons.push(`Opt-out rate ${pct(m.optout_rate)} > ${pct(t.maxOpt)}.`);
  }
  if (m.drop_rate !== null && m.drop_rate > t.maxDrop) {
    flags.push("drop-offs");
    reasons.push(`Cancelled + waitlisted ${pct(m.drop_rate)} of registrants > ${pct(t.maxDrop)}.`);
  }
  if (phase !== "pre_event") {
    if (m.show_rate !== null && m.show_rate < t.minShow) {
      flags.push("low show rate");
      reasons.push(`Registrant → visitor ${pct(m.show_rate)} < ${pct(t.minShow)}.`);
    }
    if (m.cost_per_visitor !== null && m.cost_per_visitor > t.maxCpv) {
      flags.push("cost per visitor");
      reasons.push(`Cost per visitor ${inr(m.cost_per_visitor)} > ${inr(t.maxCpv)}.`);
    }
  }
  if (flags.length >= 2) return { status: "STOP", flags, reasons };
  if (flags.length === 1) return { status: "FIX", flags, reasons };
  const hiOk = m.high_intent_share !== null && m.high_intent_share >= t.scaleHi;
  const costOk = Number(m.spend_inr) <= 0 || (m.cost_per_high_intent !== null && m.cost_per_high_intent <= t.scaleCphi);
  if (hiOk && costOk) {
    return {
      status: "SCALE",
      flags,
      reasons: [
        `High-intent share ${pct(m.high_intent_share!)} ≥ ${pct(t.scaleHi)}` +
          (Number(m.spend_inr) > 0 ? ` and ${inr(m.cost_per_high_intent!)} per high-intent person ≤ ${inr(t.scaleCphi)}.` : " with no paid spend."),
      ],
    };
  }
  return { status: "WATCH", flags, reasons: ["No red flags, but not yet at scale thresholds."] };
}
