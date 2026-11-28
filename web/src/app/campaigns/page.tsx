import Link from "next/link";
import { Card, CardHeader, Origin, PageHeader, Td, Th, VerdictBadge } from "@/components/ui";
import { CampaignBars, ShareChart } from "@/components/charts";
import { AskCopilot } from "@/components/shell/AppShell";
import { resolveAsOf } from "@/lib/server";
import { addDays, compareSnapshots, findBottlenecks, getAssumptions, getCampaignMetrics, getTotals, phaseOf } from "@/lib/metrics";
import { campaignColor, fmtDate, inr, num, pct, signed } from "@/lib/format";

type SP = { searchParams: Promise<Record<string, string | string[] | undefined>> };

export default async function CampaignsPage({ searchParams }: SP) {
  const { db, asOf, event } = await resolveAsOf(searchParams);
  const sp = await searchParams;
  const windowDays = Math.max(1, Math.min(60, Number(sp.window ?? 7) || 7));
  const from = addDays(asOf, -windowDays);
  const phase = phaseOf(asOf, event);
  const post = phase !== "pre_event";
  const [rows, totals, change, a] = await Promise.all([
    getCampaignMetrics(db, asOf), getTotals(db, asOf), compareSnapshots(db, from, asOf), getAssumptions(db),
  ]);
  const named = rows.filter((r) => r.campaign_id);
  const unattributed = rows.find((r) => !r.campaign_id);
  const bottlenecks = findBottlenecks(rows, totals, phase);

  const costMetric = post
    ? { title: "Cost per verified visitor", data: named.map((r) => ({ id: r.campaign_id!, label: r.label, value: r.cost_per_visitor })), ref: a.rule_max_cost_per_visitor, refLabel: `flag > ${inr(a.rule_max_cost_per_visitor)}` }
    : { title: "Spend per high-intent person (leading indicator)", data: named.map((r) => ({ id: r.campaign_id!, label: r.label, value: r.cost_per_high_intent })), ref: a.rule_max_cost_per_high_intent, refLabel: `flag > ${inr(a.rule_max_cost_per_high_intent)}` };

  return (
    <div className="space-y-4">
      <PageHeader
        title="Campaigns"
        description={<>Scorecard as of {fmtDate(asOf)}. Verdicts come from the scale / fix / stop rules on the Assumptions page (backtested on 2025). Attribution = the campaign recorded on each registration / check-in.</>}
        right={<AskCopilot prompt={`Compare all campaigns as of ${asOf}. Which should we scale, fix or stop, and where would you move budget?`} label="Compare campaigns" />}
      />

      <Card>
        <CardHeader title="Campaign scorecard" subtitle="Click a campaign to manage it. Hover a verdict for its reasons." right={<Origin kind="derived" />} />
        <div className="overflow-x-auto">
          <table className="w-full min-w-[1350px] border-collapse">
            <thead>
              <tr>
                <Th>Campaign</Th><Th>Verdict</Th><Th right>Spend</Th><Th right>Budget used</Th><Th right>Identified</Th>
                <Th right>High-intent</Th><Th right>Registrants</Th><Th right>Lead→reg</Th><Th right>₹/registrant</Th>
                <Th right>₹/high-intent</Th><Th right>Drop rate</Th><Th right>Opt-out</Th><Th right>Visitors</Th><Th right>Show rate</Th><Th right>₹/visitor</Th><Th right>Efficiency</Th>
              </tr>
            </thead>
            <tbody>
              {named.map((r) => (
                <tr key={r.campaign_id} className="hover:bg-slate-50/60">
                  <Td className="min-w-[220px] whitespace-nowrap">
                    <Link href={`/campaigns/${r.campaign_id}?asOf=${asOf}`} className="flex items-center gap-2 font-semibold hover:underline">
                      <span className="inline-block h-2.5 w-2.5 shrink-0 rounded-full" style={{ background: campaignColor(r.campaign_id) }} />
                      {r.label}
                    </Link>
                    <div className="pl-[18px] text-[11px] text-ink-2">{r.campaign_id} · {r.channel} · {r.owner_name} · <span className="capitalize">{r.status}</span></div>
                  </Td>
                  <Td><VerdictBadge status={r.verdict.status} title={r.verdict.reasons.join(" ")} /></Td>
                  <Td right>{inr(r.spend_inr)}</Td>
                  <Td right className={r.budget_used !== null && r.budget_used > 1 ? "font-semibold text-red-700" : ""}>{pct(r.budget_used, 0)}<div className="text-[10.5px] text-ink-3">of {inr(r.budget_allocation_inr, { compact: true })}</div></Td>
                  <Td right>{num(r.identified_people)}</Td>
                  <Td right>{pct(r.high_intent_share, 0)}</Td>
                  <Td right>{num(r.registrants)}</Td>
                  <Td right>{pct(r.lead_to_registrant, 0)}</Td>
                  <Td right>{inr(r.cost_per_registrant)}</Td>
                  <Td right>{inr(r.cost_per_high_intent)}</Td>
                  <Td right>{pct(r.drop_rate, 1)}</Td>
                  <Td right>{pct(r.optout_rate, 1)}</Td>
                  <Td right>{post ? num(r.visitors) : "—"}</Td>
                  <Td right>{pct(r.show_rate, 0)}</Td>
                  <Td right>{inr(r.cost_per_visitor)}</Td>
                  <Td right>{r.efficiency_index === null ? "—" : r.efficiency_index.toFixed(2)}</Td>
                </tr>
              ))}
              {unattributed ? (
                <tr className="text-ink-2">
                  <Td><span className="pl-[18px]">Unattributed (walk-ins / no campaign)</span></Td>
                  <Td><VerdictBadge status="N/A" /></Td>
                  <Td right>—</Td><Td right>—</Td><Td right>{num(unattributed.identified_people)}</Td><Td right>—</Td>
                  <Td right>{num(unattributed.registrants)}</Td><Td right>—</Td><Td right>—</Td><Td right>—</Td><Td right>—</Td><Td right>—</Td>
                  <Td right>{post ? num(unattributed.visitors) : "—"}</Td><Td right>—</Td><Td right>—</Td><Td right>—</Td>
                </tr>
              ) : null}
            </tbody>
          </table>
        </div>
        <div className="px-4 py-2.5 text-[11px] text-ink-2">
          High-intent = identified person who downloaded the brochure or submitted a question. Drop rate = cancelled + waitlisted share of registrants. Efficiency = share of registrants ÷ share of spend.
          Budget allocations are simulated plan values (<Origin kind="plan" />). Visitors, show rate and ₹/visitor exist only after the event starts.
        </div>
      </Card>

      <div className="grid gap-4 xl:grid-cols-2">
        <Card>
          <CardHeader title={costMetric.title} subtitle={post ? "Spend ÷ distinct verified external visitors attributed to the campaign." : "Spend ÷ identified people who showed intent. In 2025 this separated the weak channels by mid-February — weeks before cost per visitor existed."} />
          <div className="px-2 pb-3"><CampaignBars data={costMetric.data} format="inr" reference={costMetric.ref} referenceLabel={costMetric.refLabel} /></div>
        </Card>
        <Card>
          <CardHeader title="Where the money goes vs what it returns" subtitle="A campaign whose spend share exceeds its registrant/visitor share is subsidised by the others." />
          <div className="px-2 pb-3">
            <ShareChart showVisitors={post} data={named.map((r) => ({ label: r.label, spend: r.spend_share ?? 0, registrants: r.registrant_share ?? 0, visitors: r.visitor_share }))} />
          </div>
        </Card>
      </div>

      <div className="grid gap-4 xl:grid-cols-5">
        <Card className="xl:col-span-2">
          <CardHeader title="Bottlenecks" subtitle="Each campaign's weakest funnel stage relative to the whole portfolio (only gaps worse than −5%)." />
          <ul className="space-y-2 px-4 pb-4 text-[12.5px]">
            {bottlenecks.length === 0 ? <li className="text-ink-2">No campaign is more than 5% below the portfolio at any stage.</li> : null}
            {bottlenecks.map((b) => (
              <li key={b.campaign_id} className="flex items-start gap-2">
                <span className="mt-1 inline-block h-2 w-2 shrink-0 rounded-full" style={{ background: campaignColor(b.campaign_id) }} />
                <span><span className="font-semibold">{b.label}</span> — {b.stage}: {pct(b.campaign_rate, 1)} vs {pct(b.portfolio_rate, 1)} portfolio <span className="text-red-700">({pct(b.gap, 0)})</span></span>
              </li>
            ))}
          </ul>
        </Card>

        <Card className="xl:col-span-3">
          <CardHeader
            title={`What changed in the last ${windowDays} days`}
            subtitle={`${fmtDate(from)} → ${fmtDate(asOf)}. Period cost per registrant = spend added ÷ registrants added in the window.`}
            right={
              <div className="flex gap-1">
                {[7, 14, 28].map((w) => (
                  <Link key={w} href={`/campaigns?asOf=${asOf}&window=${w}`} className={`rounded px-2 py-0.5 text-[11.5px] ${w === windowDays ? "bg-ink text-white" : "bg-slate-100 text-ink-2"}`}>{w}d</Link>
                ))}
              </div>
            }
          />
          <div className="overflow-x-auto">
            <table className="w-full border-collapse">
              <thead><tr><Th>Campaign</Th><Th right>+Spend</Th><Th right>+Identified</Th><Th right>+Registrants</Th><Th right>Period ₹/reg</Th><Th right>Net cancels+waitlist</Th><Th right>+Opt-outs</Th><Th>Verdict change</Th></tr></thead>
              <tbody>
                {change.campaigns.filter((c) => c.campaign_id).map((c) => (
                  <tr key={c.campaign_id}>
                    <Td className="font-medium">{c.label}</Td>
                    <Td right>{inr(c.delta.spend_inr)}</Td>
                    <Td right>{signed(c.delta.identified_people)}</Td>
                    <Td right>{signed(c.delta.registrants)}</Td>
                    <Td right>{c.cost_per_registrant_in_period === null ? "—" : inr(c.cost_per_registrant_in_period)}</Td>
                    <Td right>{signed(c.delta.cancelled + c.delta.waitlisted)}</Td>
                    <Td right>{signed(c.delta.opted_out)}</Td>
                    <Td>{c.verdict_from === c.verdict_to ? <span className="text-ink-3">no change</span> : <span className="inline-flex items-center gap-1">{c.verdict_from ? <VerdictBadge status={c.verdict_from} /> : null} → <VerdictBadge status={c.verdict_to} /></span>}</Td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="px-4 py-2.5 text-[12px] text-ink-2">
            Portfolio: {signed(change.totals_delta.registrants)} registrants, {inr(change.totals_delta.spend_inr)} spend, {signed(change.totals_delta.visitors)} visitors in the window.
          </div>
        </Card>
      </div>
    </div>
  );
}
