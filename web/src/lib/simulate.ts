/**
 * Budget reallocation simulator (shared by the Decide page and the copilot).
 *
 * For each campaign we estimate an *average* cost per visitor:
 *   - after the event starts: observed spend / verified visitors;
 *   - before the event: spend / predicted visitors, where predicted visitors =
 *     confirmed registrants × show-rate assumption × an intent adjustment
 *     (campaigns with a lower high-intent share than the portfolio are assumed to
 *     show up less — the 2025 pattern; labelled as an assumption).
 * Added spend is assumed to cost (1 + diminishing_returns) × average; removed
 * spend is assumed to remove visitors at the average rate. This is a planning
 * aid, not a causal estimate.
 */
import type { CampaignMetrics, Phase } from "./metrics";

export interface Move { from: string; to: string; amount_inr: number }

export interface SimCampaign {
  campaign_id: string; label: string; spend_inr: number;
  basis: "observed" | "predicted";
  avg_cost_per_visitor: number | null;
  visitors_basis: number;
  registrants: number;
  low_sample: boolean;   // below rule_min_sample_registrants: cost basis is unreliable
}

export function simBasis(rows: CampaignMetrics[], phase: Phase, a: Record<string, number>): SimCampaign[] {
  const show = a.show_rate_confirmed ?? 0.75;
  const minSample = a.rule_min_sample_registrants ?? 100;
  const tot = rows.reduce((s, r) => ({ hi: s.hi + Number(r.high_intent_people), ppl: s.ppl + Number(r.identified_people) }), { hi: 0, ppl: 0 });
  const portHi = tot.ppl ? tot.hi / tot.ppl : 0.5;
  return rows
    .filter((r) => r.campaign_id)
    .map((r) => {
      let visitors: number;
      let basis: "observed" | "predicted";
      if (phase === "pre_event") {
        const intent = r.high_intent_share ?? portHi;
        const adj = Math.min(1.3, Math.max(0.6, 0.6 + 0.4 * (intent / (portHi || 1))));
        visitors = Number(r.confirmed) * Math.min(0.97, show * adj);
        basis = "predicted";
      } else {
        visitors = Number(r.visitors);
        basis = "observed";
      }
      const spend = Number(r.spend_inr);
      return {
        campaign_id: r.campaign_id!, label: r.label, spend_inr: spend, basis,
        avg_cost_per_visitor: spend > 0 && visitors > 0 ? spend / visitors : null,
        visitors_basis: Math.round(visitors),
        registrants: Number(r.registrants),
        low_sample: Number(r.registrants) < minSample,
      };
    });
}

export function simulateMoves(basis: SimCampaign[], moves: Move[], diminishing = 0.3) {
  const by = new Map(basis.map((b) => [b.campaign_id, b]));
  const lines = moves.map((m) => {
    const from = by.get(m.from);
    const to = by.get(m.to);
    const issues: string[] = [];
    if (!from) issues.push(`Unknown source campaign ${m.from}.`);
    if (!to) issues.push(`Unknown target campaign ${m.to}.`);
    if (from && from.avg_cost_per_visitor === null) issues.push(`${from.label} has no paid cost basis (no spend or no visitors).`);
    if (to && to.avg_cost_per_visitor === null) issues.push(`${to.label} has no paid cost basis (no spend or no visitors), so added spend cannot be priced.`);
    if (issues.length) return { ...m, lost_visitors: null, gained_visitors: null, net_visitors: null, issues, warnings: [] as string[] };
    const warnings: string[] = [];
    for (const c of [from!, to!]) {
      if (c.low_sample) warnings.push(`${c.label} has only ${c.registrants} registrants (below the minimum sample) — its cost basis is unreliable; channels that ramp late (e.g. referrals) look expensive early.`);
      if (c.basis === "predicted") warnings.push(`${c.label}: visitors are predicted from confirmed registrants (assumption), not observed.`);
    }
    const lost = m.amount_inr / from!.avg_cost_per_visitor!;
    const gained = m.amount_inr / (to!.avg_cost_per_visitor! * (1 + diminishing));
    return {
      ...m,
      from_label: from!.label, to_label: to!.label,
      from_cpv: Math.round(from!.avg_cost_per_visitor!), to_marginal_cpv: Math.round(to!.avg_cost_per_visitor! * (1 + diminishing)),
      lost_visitors: Math.round(lost), gained_visitors: Math.round(gained), net_visitors: Math.round(gained - lost), issues, warnings: [...new Set(warnings)],
    };
  });
  const net = lines.reduce((s, l) => s + (l.net_visitors ?? 0), 0);
  return { diminishing_returns: diminishing, lines, net_visitors: net };
}
