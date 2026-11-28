/**
 * Metrics service — the single TypeScript entry point to the SQL metric layer.
 * Raw counts come from SQL (db/migrations/002_metrics.sql); every ratio,
 * projection and verdict is derived here once and reused by the dashboard
 * pages AND the copilot tools.
 */
import type { Db } from "./db";
import { evaluateCampaign, type Verdict } from "./rules";

// ------------------------------------------------------------------ types
export type Assumptions = Record<string, number>;

export interface EventInfo {
  event_name: string;
  history_start: string;
  history_end: string;
  event_starts_at: string;
  event_ends_at: string;
  timezone: string;
  currency: string;
}

export interface Targets {
  target_version: string;
  effective_at: string;
  identified_external_people_goal: number;
  registration_goal: number;
  unique_external_visitors_goal: number;
  marketing_budget_inr: number;
}

export interface Totals {
  spend_inr: number; impressions: number; clicks: number; reported_reach_sum: number;
  landing_page_sessions: number; anon_registration_starts: number;
  identified_people: number; identified_reg_starters: number; high_intent_people: number;
  registrants: number; confirmed: number; cancelled: number; waitlisted: number; interested_only: number;
  visitors: number; registered_visitors: number; walk_in_visitors: number;
  two_day_visitors: number; manual_only_visitors: number;
}

export interface CampaignRaw {
  campaign_id: string | null; campaign_name: string | null; channel: string | null;
  owner_id: string | null; owner_name: string | null; status: string | null;
  budget_allocation_inr: number | null;
  spend_inr: number; impressions: number; clicks: number; reported_reach_sum: number;
  landing_page_sessions: number; anon_registration_starts: number; active_days: number;
  identified_people: number; identified_reg_starters: number; high_intent_people: number;
  nurture_sent: number; nurture_opened: number; nurture_clicked: number; opted_out: number;
  registrants: number; confirmed: number; cancelled: number; waitlisted: number; interested_only: number;
  visitors: number; registered_visitors: number;
}

export interface CampaignMetrics extends CampaignRaw {
  label: string;
  ctr: number | null;
  lead_to_registrant: number | null;
  high_intent_share: number | null;
  optout_rate: number | null;
  drop_rate: number | null;
  confirmed_share: number | null;
  show_rate: number | null;          // registrant -> verified visitor (only after event start)
  cost_per_identified: number | null;
  cost_per_registrant: number | null;
  cost_per_high_intent: number | null;
  cost_per_visitor: number | null;
  spend_share: number | null;
  registrant_share: number | null;
  visitor_share: number | null;
  efficiency_index: number | null;   // registrant share / spend share
  budget_used: number | null;        // spend / allocation (allocation is simulated)
  verdict: Verdict;
}

export type Phase = "pre_event" | "event_live" | "post_event";

export interface Overview {
  as_of: string;
  phase: Phase;
  event: EventInfo;
  days_to_event: number;
  targets: Targets | null;
  totals: Totals;
  rates: {
    lead_to_registrant: number | null;
    registrant_to_confirmed: number | null;
    confirmed_to_visitor: number | null;
    registrant_to_visitor: number | null;
    high_intent_share: number | null;
    ctr: number | null;
    cost_per_registrant: number | null;
    cost_per_visitor: number | null;
  };
  progress: {
    identified_people: number | null;
    registrants: number | null;
    visitors: number | null;
    budget_used: number | null;
  };
  pace: {
    campaign_week: number;
    expected_share_of_final: number;     // from the planning pace curve
    expected_registrants_now: number | null;
    registrants_vs_pace: number | null;  // actual / expected
  };
  projection: {
    method: string;
    window_days: number;
    registrant_run_rate_per_day: number;
    spend_run_rate_per_day: number;
    projected_registrants: number;
    projected_confirmed: number;
    projected_visitors: number;
    projected_spend: number;
    projected_vs_visitor_goal: number | null;
    projected_vs_budget: number | null;
    required_registrants_per_day: number | null;
    assumptions_used: string[];
  };
}

// ------------------------------------------------------------------ helpers
export const ratio = (a: number | null | undefined, b: number | null | undefined): number | null =>
  a === null || a === undefined || !b ? null : a / b;

const round = (v: number, d = 0) => Math.round(v * 10 ** d) / 10 ** d;

export function addDays(date: string, days: number): string {
  const d = new Date(`${date}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

export function daysBetween(a: string, b: string): number {
  return Math.round((Date.parse(`${b.slice(0, 10)}T00:00:00Z`) - Date.parse(`${a.slice(0, 10)}T00:00:00Z`)) / 86_400_000);
}

/**
 * Planning pace curve: cumulative share of final registrations by campaign week
 * (12-week campaign ending at event start). Derived from the 2025 registrations
 * (analysis/growth_model.py -> pace_curve). It is a PLANNING ASSUMPTION for the
 * next edition; on the 2025 replay it is partly circular, which we disclose.
 */
export const PACE_CURVE = [0, 0.013, 0.052, 0.124, 0.223, 0.33, 0.419, 0.481, 0.574, 0.689, 0.816, 0.939, 1.0];

export function paceShare(week: number): number {
  if (week <= 0) return 0;
  if (week >= 12) return 1;
  const lo = Math.floor(week);
  const frac = week - lo;
  return PACE_CURVE[lo] + (PACE_CURVE[lo + 1] - PACE_CURVE[lo]) * frac;
}

// ------------------------------------------------------------------ loaders
export async function getEvent(db: Db): Promise<EventInfo> {
  const [e] = await db.query<EventInfo>("select * from v_event");
  return e;
}

export async function getAssumptions(db: Db): Promise<Assumptions> {
  const rows = await db.query<{ key: string; value: number }>("select key, value from assumptions");
  return Object.fromEntries(rows.map((r) => [r.key, Number(r.value)]));
}

export async function getTargets(db: Db, asOf: string): Promise<Targets | null> {
  const [t] = await db.query<Targets>("select * from fn_targets_asof($1)", [asOf]);
  return t ?? null;
}

export async function getTotals(db: Db, asOf: string): Promise<Totals> {
  const [t] = await db.query<Totals>("select * from fn_funnel_totals($1)", [asOf]);
  return t;
}

export function phaseOf(asOf: string, ev: EventInfo): Phase {
  const cutoff = `${addDays(asOf, 1)}T00:00:00`;
  if (cutoff <= ev.event_starts_at) return "pre_event";
  if (asOf <= ev.event_ends_at.slice(0, 10)) return "event_live";
  return "post_event";
}

export async function getCampaignMetrics(db: Db, asOf: string, opts?: { assumptions?: Assumptions; event?: EventInfo }) {
  const [rows, a, ev] = await Promise.all([
    db.query<CampaignRaw>("select * from fn_campaign_metrics($1)", [asOf]),
    opts?.assumptions ? Promise.resolve(opts.assumptions) : getAssumptions(db),
    opts?.event ? Promise.resolve(opts.event) : getEvent(db),
  ]);
  const phase = phaseOf(asOf, ev);
  const tot = rows.reduce(
    (s, r) => ({ spend: s.spend + Number(r.spend_inr), regs: s.regs + Number(r.registrants), vis: s.vis + Number(r.visitors) }),
    { spend: 0, regs: 0, vis: 0 },
  );
  return rows.map((r): CampaignMetrics => {
    const spend = Number(r.spend_inr);
    const m: CampaignMetrics = {
      ...r,
      label: r.campaign_name ?? (r.campaign_id ? r.campaign_id : "Unattributed (walk-ins / no campaign)"),
      ctr: ratio(r.clicks, r.impressions),
      lead_to_registrant: ratio(r.registrants, r.identified_people),
      high_intent_share: ratio(r.high_intent_people, r.identified_people),
      optout_rate: ratio(r.opted_out, r.identified_people),
      drop_rate: ratio(Number(r.cancelled) + Number(r.waitlisted), r.registrants),
      confirmed_share: ratio(r.confirmed, r.registrants),
      show_rate: phase === "pre_event" ? null : ratio(r.registered_visitors, r.registrants),
      cost_per_identified: spend > 0 ? ratio(spend, r.identified_people) : null,
      cost_per_registrant: spend > 0 ? ratio(spend, r.registrants) : null,
      cost_per_high_intent: spend > 0 ? ratio(spend, r.high_intent_people) : null,
      cost_per_visitor: spend > 0 && phase !== "pre_event" ? ratio(spend, r.visitors) : null,
      spend_share: ratio(spend, tot.spend),
      registrant_share: ratio(r.registrants, tot.regs),
      visitor_share: phase === "pre_event" ? null : ratio(r.visitors, tot.vis),
      efficiency_index: spend > 0 ? ratio(ratio(r.registrants, tot.regs), ratio(spend, tot.spend)) : null,
      budget_used: ratio(spend, r.budget_allocation_inr),
      verdict: { status: "LEARNING", flags: [], reasons: [] },
    };
    m.verdict = r.campaign_id ? evaluateCampaign(m, a, phase) : { status: "N/A", flags: [], reasons: ["Unattributed traffic is not a campaign; no verdict."] };
    return m;
  });
}

export async function getDailySeries(db: Db, asOf: string) {
  return db.query<{
    d: string; campaign_id: string | null; spend_inr: number; impressions: number; clicks: number;
    landing_page_sessions: number; anon_registration_starts: number; new_people: number;
    new_registrants: number; confirmed_delta: number; new_visitors: number;
  }>("select * from fn_daily_series($1)", [asOf]);
}

export async function getDataQuality(db: Db, asOf: string) {
  const [r] = await db.query<{ fn_data_quality: Record<string, unknown> }>("select fn_data_quality($1)", [asOf]);
  return r.fn_data_quality;
}

/** Registrants/spend added in the trailing window ending at asOf (inclusive). */
async function runRates(db: Db, asOf: string, windowDays: number) {
  const from = addDays(asOf, -windowDays + 1);
  const [r] = await db.query<{ regs: number; spend: number }>(
    `select coalesce(sum(new_registrants),0)::int regs, coalesce(sum(spend_inr),0)::bigint spend
       from fn_daily_series($1) where d >= $2::date`,
    [asOf, from],
  );
  return { regsPerDay: Number(r.regs) / windowDays, spendPerDay: Number(r.spend) / windowDays };
}

export async function getOverview(db: Db, asOf: string): Promise<Overview> {
  const [ev, targets, totals, a] = await Promise.all([getEvent(db), getTargets(db, asOf), getTotals(db, asOf), getAssumptions(db)]);
  const phase = phaseOf(asOf, ev);
  const eventDay = ev.event_starts_at.slice(0, 10);
  const daysToEvent = Math.max(0, daysBetween(asOf, eventDay));
  const windowDays = Math.round(a.pace_window_days ?? 14);
  const rr = await runRates(db, asOf, windowDays);

  // Pace vs the planning curve: 12-week campaign ending on event day.
  const campaignWeek = Math.max(0, Math.min(12, 12 - daysBetween(asOf, eventDay) / 7));
  const share = paceShare(campaignWeek);
  const expectedNow = targets ? targets.registration_goal * share : null;

  const showRate = a.show_rate_confirmed ?? 0.75;
  const walkIns = a.walk_ins_expected ?? 0;
  const confirmedShare = totals.registrants ? totals.confirmed / totals.registrants : 0.9;
  const assumptionsUsed: string[] = [];
  let projRegs: number, projConfirmed: number, projVisitors: number, method: string;
  if (phase === "pre_event") {
    projRegs = totals.registrants + rr.regsPerDay * daysToEvent;
    projConfirmed = projRegs * confirmedShare;
    projVisitors = projConfirmed * showRate + walkIns;
    method = `Run-rate: last ${windowDays} days of new registrants extended to event start; confirmed share held at today's level; visitors = confirmed × show-rate assumption + expected walk-ins.`;
    assumptionsUsed.push(`show_rate_confirmed = ${showRate}`, `walk_ins_expected = ${walkIns}`, `pace_window_days = ${windowDays}`);
  } else {
    projRegs = totals.registrants;
    projConfirmed = totals.confirmed;
    projVisitors = totals.visitors;
    method = phase === "event_live"
      ? "Event in progress: actual verified visitors so far (no projection of remaining hours)."
      : "Event finished: actual verified external visitors.";
  }
  const projSpend = totals.spend_inr + (phase === "pre_event" ? rr.spendPerDay * daysToEvent : 0);

  return {
    as_of: asOf,
    phase,
    event: ev,
    days_to_event: daysToEvent,
    targets,
    totals,
    rates: {
      lead_to_registrant: ratio(totals.registrants, totals.identified_people),
      registrant_to_confirmed: ratio(totals.confirmed, totals.registrants),
      // registered visitors / confirmed registrants (in 2025 every registered visitor was 'confirmed')
      confirmed_to_visitor: phase === "pre_event" ? null : ratio(totals.registered_visitors, totals.confirmed),
      registrant_to_visitor: phase === "pre_event" ? null : ratio(totals.registered_visitors, totals.registrants),
      high_intent_share: ratio(totals.high_intent_people, totals.identified_people),
      ctr: ratio(totals.clicks, totals.impressions),
      cost_per_registrant: ratio(totals.spend_inr, totals.registrants),
      cost_per_visitor: phase === "pre_event" ? null : ratio(totals.spend_inr, totals.visitors),
    },
    progress: {
      identified_people: targets ? ratio(totals.identified_people, targets.identified_external_people_goal) : null,
      registrants: targets ? ratio(totals.registrants, targets.registration_goal) : null,
      visitors: targets ? ratio(totals.visitors, targets.unique_external_visitors_goal) : null,
      budget_used: targets ? ratio(totals.spend_inr, targets.marketing_budget_inr) : null,
    },
    pace: {
      campaign_week: round(campaignWeek, 1),
      expected_share_of_final: round(share, 3),
      expected_registrants_now: expectedNow === null ? null : Math.round(expectedNow),
      registrants_vs_pace: expectedNow ? round(totals.registrants / expectedNow, 3) : null,
    },
    projection: {
      method,
      window_days: windowDays,
      registrant_run_rate_per_day: round(rr.regsPerDay, 1),
      spend_run_rate_per_day: Math.round(rr.spendPerDay),
      projected_registrants: Math.round(projRegs),
      projected_confirmed: Math.round(projConfirmed),
      projected_visitors: Math.round(projVisitors),
      projected_spend: Math.round(projSpend),
      projected_vs_visitor_goal: targets ? round(projVisitors / targets.unique_external_visitors_goal, 3) : null,
      projected_vs_budget: targets ? round(projSpend / targets.marketing_budget_inr, 3) : null,
      required_registrants_per_day: targets && phase === "pre_event" && daysToEvent > 0
        ? round(Math.max(0, targets.registration_goal - totals.registrants) / daysToEvent, 1)
        : null,
      assumptions_used: assumptionsUsed,
    },
  };
}

// ------------------------------------------------------------------ diagnosis
export interface Bottleneck {
  campaign_id: string; label: string; stage: string;
  campaign_rate: number; portfolio_rate: number; gap: number;
}

/** For each campaign, the funnel stage where it under-performs the portfolio most. */
export function findBottlenecks(rows: CampaignMetrics[], totals: Totals, phase: Phase): Bottleneck[] {
  const port = {
    ctr: ratio(totals.clicks, totals.impressions),
    lead_to_registrant: ratio(totals.registrants, totals.identified_people),
    high_intent_share: ratio(totals.high_intent_people, totals.identified_people),
    confirmed_share: ratio(totals.confirmed, totals.registrants),
    show_rate: phase === "pre_event" ? null : ratio(totals.registered_visitors, totals.registrants),
  };
  const stages: [keyof typeof port, string][] = [
    ["ctr", "Impression → click (CTR)"],
    ["high_intent_share", "Interest quality (high-intent share)"],
    ["lead_to_registrant", "Identified person → registrant"],
    ["confirmed_share", "Registrant → confirmed"],
    ["show_rate", "Registrant → verified visitor"],
  ];
  const out: Bottleneck[] = [];
  for (const r of rows) {
    if (!r.campaign_id) continue;
    let worst: Bottleneck | null = null;
    for (const [k, label] of stages) {
      const c = r[k] as number | null;
      const p = port[k];
      if (c === null || p === null || !p) continue;
      const gap = c / p - 1;
      if (!worst || gap < worst.gap) worst = { campaign_id: r.campaign_id, label: r.label, stage: label, campaign_rate: c, portfolio_rate: p, gap };
    }
    if (worst && worst.gap < -0.05) out.push(worst);
  }
  return out.sort((x, y) => x.gap - y.gap);
}

/** What changed between two snapshots, per campaign and in total. */
export async function compareSnapshots(db: Db, from: string, to: string) {
  const a = await getAssumptions(db);
  const ev = await getEvent(db);
  const [ra, rb, ta, tb] = await Promise.all([
    getCampaignMetrics(db, from, { assumptions: a, event: ev }),
    getCampaignMetrics(db, to, { assumptions: a, event: ev }),
    getTotals(db, from),
    getTotals(db, to),
  ]);
  const keys = ["spend_inr", "identified_people", "high_intent_people", "registrants", "confirmed", "cancelled", "waitlisted", "opted_out", "visitors"] as const;
  const campaigns = rb.map((b) => {
    const prev = ra.find((x) => x.campaign_id === b.campaign_id);
    const delta: Record<string, number> = {};
    for (const k of keys) delta[k] = Number(b[k]) - Number(prev?.[k] ?? 0);
    return {
      campaign_id: b.campaign_id, label: b.label, delta,
      cost_per_registrant_in_period: delta.registrants > 0 && delta.spend_inr > 0 ? Math.round(delta.spend_inr / delta.registrants) : null,
      verdict_from: prev?.verdict.status ?? null, verdict_to: b.verdict.status,
    };
  });
  const totalDelta: Record<string, number> = {};
  for (const k of Object.keys(tb) as (keyof Totals)[]) totalDelta[k] = Number(tb[k]) - Number(ta[k]);
  return { from, to, days: daysBetween(from, to), totals_delta: totalDelta, campaigns };
}
