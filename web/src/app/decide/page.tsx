import Link from "next/link";
import { Card, CardHeader, Origin, PageHeader, Td, Th, VerdictBadge } from "@/components/ui";
import { Simulator } from "@/components/simulator";
import { resolveAsOf } from "@/lib/server";
import { addDays, getAssumptions, getCampaignMetrics, getOverview, phaseOf } from "@/lib/metrics";
import { simBasis, simulateMoves, type Move } from "@/lib/simulate";
import { campaignColor, fmtDate, fmtShort, inr, num, pct, signed } from "@/lib/format";

type SP = { searchParams: Promise<Record<string, string | string[] | undefined>> };

export default async function DecidePage({ searchParams }: SP) {
  const { db, asOf, event } = await resolveAsOf(searchParams);
  const a = await getAssumptions(db);
  const phase = phaseOf(asOf, event);
  const [rows, o] = await Promise.all([getCampaignMetrics(db, asOf, { assumptions: a, event }), getOverview(db, asOf)]);
  const named = rows.filter((r) => r.campaign_id);
  const basis = simBasis(rows, phase, a);
  const dim = a.sim_diminishing_returns ?? 0.3;

  // Recommended moves: from STOP/FIX campaigns to the cheapest SCALE campaigns.
  const losers = named.filter((r) => r.verdict.status === "STOP" || r.verdict.status === "FIX");
  const winners = basis
    .filter((b) => named.find((r) => r.campaign_id === b.campaign_id)?.verdict.status === "SCALE" && b.avg_cost_per_visitor !== null)
    .sort((x, y) => x.avg_cost_per_visitor! - y.avg_cost_per_visitor!);
  const recMoves: Move[] = [];
  losers.forEach((l, i) => {
    const to = winners[i % Math.max(1, winners.length)];
    if (!to) return;
    const remaining = Math.max(0, Number(l.budget_allocation_inr ?? 0) - Number(l.spend_inr));
    const amount = phase === "pre_event"
      ? Math.round((remaining > 0 ? remaining : Number(l.spend_inr) * 0.3) / 1000) * 1000
      : Math.round((Number(l.spend_inr) * 0.3) / 1000) * 1000;
    if (amount > 0) recMoves.push({ from: l.campaign_id!, to: to.campaign_id, amount_inr: amount });
  });
  const rec = simulateMoves(basis, recMoves, dim);

  // Portfolio verdict grid (weekly).
  const sundays: string[] = [];
  for (let d = "2025-01-26"; d <= asOf; d = addDays(d, 7)) sundays.push(d);
  const grid = await Promise.all(sundays.map(async (d) => ({ d, rows: await getCampaignMetrics(db, d, { assumptions: a, event }) })));

  const budget = o.targets?.marketing_budget_inr ?? 0;
  const allocated = named.reduce((s, r) => s + Number(r.budget_allocation_inr ?? 0), 0);

  return (
    <div className="space-y-4">
      <PageHeader
        title="Decide"
        description={<>Where should the next rupee go? Verdicts and costs as of {fmtDate(asOf)}. {phase === "pre_event" ? "Before the event, visitors are predicted from confirmed registrants (assumption)." : "After the event, costs use observed verified visitors — moves are a retrospective “what if”."}</>}
      />

      <div className="grid gap-4 xl:grid-cols-3">
        <Card className="xl:col-span-2">
          <CardHeader title="Recommended reallocation" subtitle="Rule-based: shift budget from STOP/FIX campaigns to the cheapest SCALE campaigns. Edit any line below to test your own plan." right={<Origin kind="assumption" />} />
          <div className="px-4 pb-4">
            {recMoves.length === 0 ? (
              <p className="py-2 text-[12.5px] text-ink-2">No campaign is flagged STOP/FIX with a SCALE campaign to receive budget — nothing to recommend at this date.</p>
            ) : (
              <ul className="mb-3 space-y-1.5 text-[12.5px]">
                {rec.lines.map((l, i) => (
                  <li key={i} className="flex flex-wrap items-center gap-1.5">
                    Move <b>{inr(l.amount_inr)}</b> from <span className="inline-flex items-center gap-1 font-medium"><span className="h-2 w-2 rounded-full" style={{ background: campaignColor(l.from) }} />{(l as { from_label?: string }).from_label}</span>
                    to <span className="inline-flex items-center gap-1 font-medium"><span className="h-2 w-2 rounded-full" style={{ background: campaignColor(l.to) }} />{(l as { to_label?: string }).to_label}</span>
                    → <b className={(l.net_visitors ?? 0) >= 0 ? "text-good-ink" : "text-red-700"}>{signed(l.net_visitors ?? 0)} visitors</b>
                  </li>
                ))}
              </ul>
            )}
            <Simulator basis={basis} diminishing={dim} initial={recMoves} />
            <p className="mt-3 text-[11.5px] text-ink-2">
              Method: removed spend loses visitors at the source campaign&apos;s average ₹/visitor; added spend buys them at the target&apos;s average × (1 + diminishing returns). Planning aid, not a causal estimate — channels saturate and audiences overlap.
            </p>
          </div>
        </Card>

        <Card>
          <CardHeader title="Budget position" right={<Origin kind="plan" />} />
          <dl className="space-y-1.5 px-4 pb-3 text-[12.5px]">
            <div className="flex justify-between"><dt className="text-ink-2">Approved budget ({o.targets?.target_version})</dt><dd className="tabular">{inr(budget)}</dd></div>
            <div className="flex justify-between"><dt className="text-ink-2">Allocated to campaigns</dt><dd className="tabular">{inr(allocated)}</dd></div>
            <div className="flex justify-between"><dt className="text-ink-2">Unallocated reserve</dt><dd className={`tabular ${budget - allocated < 0 ? "font-semibold text-red-700" : ""}`}>{inr(budget - allocated)}</dd></div>
            {budget - allocated < 0 ? <div className="rounded bg-red-50 px-2 py-1 text-[11.5px] text-red-800">Campaign allocations exceed the budget in force ({o.targets?.target_version}). Cut allocations or get the revised budget approved.</div> : null}
            <div className="flex justify-between"><dt className="text-ink-2">Net spend to date</dt><dd className="tabular">{inr(o.totals.spend_inr)}</dd></div>
            <div className="flex justify-between font-semibold"><dt>{phase === "pre_event" ? "Projected spend at event" : "Final net spend"}</dt><dd className="tabular">{inr(o.projection.projected_spend)} ({pct(o.projection.projected_vs_budget, 0)})</dd></div>
          </dl>
          <div className="border-t border-line">
            <table className="w-full border-collapse">
              <thead><tr><Th>Campaign</Th><Th right>Alloc.</Th><Th right>Spent</Th><Th right>Left</Th></tr></thead>
              <tbody>
                {named.map((r) => {
                  const left = Number(r.budget_allocation_inr ?? 0) - Number(r.spend_inr);
                  return (
                    <tr key={r.campaign_id}>
                      <Td><Link className="hover:underline" href={`/campaigns/${r.campaign_id}?asOf=${asOf}`}>{r.label}</Link></Td>
                      <Td right>{inr(r.budget_allocation_inr, { compact: true })}</Td>
                      <Td right>{inr(r.spend_inr, { compact: true })}</Td>
                      <Td right className={left < 0 ? "font-semibold text-red-700" : ""}>{inr(left, { compact: true })}</Td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </Card>
      </div>

      <Card>
        <CardHeader title="Cost basis used for decisions" subtitle={phase === "pre_event" ? "Predicted visitors = confirmed × show-rate assumption × intent adjustment (campaigns with low high-intent share are assumed to show up less)." : "Observed verified visitors."} right={<Origin kind={phase === "pre_event" ? "assumption" : "fact"} />} />
        <div className="overflow-x-auto">
          <table className="w-full border-collapse">
            <thead><tr><Th>Campaign</Th><Th>Verdict</Th><Th right>Spend</Th><Th right>{phase === "pre_event" ? "Predicted visitors" : "Visitors"}</Th><Th right>Avg ₹/visitor</Th><Th right>Marginal ₹/visitor (+{Math.round(dim * 100)}%)</Th></tr></thead>
            <tbody>
              {basis.map((b) => (
                <tr key={b.campaign_id}>
                  <Td className="font-medium">{b.label}</Td>
                  <Td><VerdictBadge status={named.find((r) => r.campaign_id === b.campaign_id)!.verdict.status} /></Td>
                  <Td right>{inr(b.spend_inr)}</Td>
                  <Td right>{num(b.visitors_basis)}</Td>
                  <Td right>{inr(b.avg_cost_per_visitor)}</Td>
                  <Td right>{b.avg_cost_per_visitor === null ? "—" : inr(b.avg_cost_per_visitor * (1 + dim))}</Td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>

      <Card>
        <CardHeader title="Verdict timeline — what the rules said each week" subtitle="Each cell is the verdict at the end of that week with the current thresholds. In 2025 Paid Social turned STOP from 23 Feb and Creators from 2 Mar; no good channel was ever stopped." />
        <div className="overflow-x-auto px-2 pb-3">
          <table className="border-collapse">
            <thead>
              <tr><Th>Campaign</Th>{grid.map((g) => <Th key={g.d} className="text-center">{fmtShort(g.d)}</Th>)}</tr>
            </thead>
            <tbody>
              {named.map((r) => (
                <tr key={r.campaign_id}>
                  <Td className="whitespace-nowrap font-medium"><span className="mr-1.5 inline-block h-2 w-2 rounded-full" style={{ background: campaignColor(r.campaign_id) }} />{r.label}</Td>
                  {grid.map((g) => {
                    const x = g.rows.find((y) => y.campaign_id === r.campaign_id)!;
                    const live = Number(x.registrants) > 0 || Number(x.spend_inr) > 0;
                    return <Td key={g.d} className="text-center">{live ? <VerdictBadge status={x.verdict.status} title={x.verdict.reasons.join(" ")} /> : <span className="text-[11px] text-ink-3">not live</span>}</Td>;
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  );
}
