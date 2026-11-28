import Link from "next/link";
import { Card, CardHeader, Origin, PageHeader, Pill, Td, Th, VerdictBadge } from "@/components/ui";
import { InitiativeEditor } from "@/components/initiative-editor";
import { AskCopilot } from "@/components/shell/AppShell";
import { resolveAsOf } from "@/lib/server";
import { getCampaignMetrics, phaseOf } from "@/lib/metrics";
import { campaignColor, inr, num, pct } from "@/lib/format";

type SP = { searchParams: Promise<Record<string, string | string[] | undefined>> };

const BET_LABEL: Record<string, [string, "green" | "blue" | "amber" | "red"]> = {
  double_down: ["Double down", "green"], test: ["Test, then scale", "blue"], deprioritize: ["Deprioritise", "amber"], reject: ["Reject", "red"],
};

const REJECTED = [
  ["Flat-fee creator / influencer deals", "2025 Creators: ₹337 per visitor, 50% show rate, STOP from 2 Mar. Only a pay-per-verified-attendee pilot (₹10k) survives."],
  ["Email nurture blasts", "Registrants sent nurture emails showed up at 69.0% vs 68.7% without — no lift — while Paid Social leads logged 117 opt-outs."],
  ["Broad-reach awareness (OOH hoardings, broad paid reach)", "Impressions are not people and cannot be attributed to visits; 2025 Paid Social had the most reach and the worst cost per visitor."],
  ["Celebrity headliner as the growth lever", "Outside a ₹3L marketing budget, binary risk, and a capacity crush at the gate (2025 peak 400 admissions/hour at 18:00)."],
  ["Per-person AI no-show prediction", "Within a channel, intent barely changes show-up (Paid Social 57% vs 62%). Show rate is a channel effect, so reallocation beats person-level scoring."],
];

export default async function PlanPage({ searchParams }: SP) {
  const { db, asOf, event } = await resolveAsOf(searchParams);
  const post = phaseOf(asOf, event) !== "pre_event";
  const [inits, owners, rows, tasks] = await Promise.all([
    db.query<Record<string, unknown>>("select i.*, m.name owner_name from initiatives i left join team_members m on m.owner_id = i.owner_id order by i.rank nulls last, i.id"),
    db.query<{ owner_id: string; name: string }>("select owner_id, name from team_members order by owner_id"),
    getCampaignMetrics(db, asOf),
    db.query<{ initiative_id: number; open: number; done: number }>("select initiative_id, count(*) filter (where status <> 'done')::int open, count(*) filter (where status = 'done')::int done from tasks where initiative_id is not null group by 1"),
  ]);
  const scored = inits.map((i): Record<string, unknown> & { cw: number | null; cpv: number | null } => {
    const conf = Number(i.confidence ?? 0);
    const vis = Number(i.expected_visitors ?? 0);
    const budget = Number(i.budget_inr ?? 0);
    return { ...i, cw: vis > 0 && conf > 0 ? budget / (vis * conf) : null, cpv: vis > 0 ? budget / vis : null };
  });
  const totals = scored.reduce((s, i) => ({ v: s.v + Number(i.expected_visitors ?? 0), vs: s.vs + Number(i.expected_visitors_stretch ?? 0), b: s.b + Number(i.budget_inr ?? 0) }), { v: 0, vs: 0, b: 0 });

  return (
    <div className="space-y-4">
      <PageHeader
        title="Strategy bets"
        description={<>The five ranked initiatives for the Hyderabad edition, each linked to the channel whose live data tests it. Ranking = <b>confidence-weighted cost per incremental visitor</b> (budget ÷ (expected visitors × confidence)), then dependency order. Contribution estimates are model outputs (analysis/growth_model.py), not facts.</>}
        right={<AskCopilot prompt={`Using the current data as of ${asOf}, are our five strategy bets still ranked correctly? Which one should get more resources and which should be cut?`} label="Re-rank with copilot" />}
      />

      <div className="grid gap-3 sm:grid-cols-4">
        {[
          ["Base-case contribution", `${num(totals.v)} visitors`, "+ organic, creator pilot & walk-ins → 2,978 modelled total"],
          ["Stretch contribution", `${num(totals.vs)} visitors`, "→ 6,451 modelled total if stretch gates are met"],
          ["Budget across bets", inr(totals.b), "of ₹3,00,000 base budget"],
          ["Capacity ceiling", "~7,400 unique", "5,000/day venue, 35% attend both days"],
        ].map(([k, v, s]) => (
          <Card key={k} className="p-3"><div className="text-[11.5px] text-ink-2">{k}</div><div className="text-lg font-semibold">{v}</div><div className="text-[11px] text-ink-2">{s}</div></Card>
        ))}
      </div>

      <Card>
        <CardHeader title="Prioritisation" subtitle="Lower confidence-weighted ₹/visitor = better bet. Confidence reflects how directly 2025 data supports the mechanism." right={<Origin kind="plan" />} />
        <div className="overflow-x-auto">
          <table className="w-full border-collapse">
            <thead><tr><Th>#</Th><Th>Initiative</Th><Th>Bet</Th><Th>Status</Th><Th right>Exp. visitors (base / stretch)</Th><Th right>Budget</Th><Th right>₹/visitor</Th><Th right>Confidence</Th><Th right>Score</Th><Th>Live signal (linked channels)</Th><Th right>Tasks</Th></tr></thead>
            <tbody>
              {scored.map((i) => {
                const linked = ((i.linked_campaign_ids as string[]) ?? []).map((cid) => rows.find((r) => r.campaign_id === cid)).filter(Boolean);
                const t = tasks.find((x) => x.initiative_id === i.id);
                const [bl, bt] = BET_LABEL[String(i.bet)] ?? ["?", "blue"];
                return (
                  <tr key={String(i.id)}>
                    <Td className="font-semibold">{String(i.rank ?? "")}</Td>
                    <Td><a href={`#i${i.id}`} className="font-semibold hover:underline">{String(i.name)}</a><div className="text-[11px] text-ink-2">{String(i.owner_name ?? "")}</div></Td>
                    <Td><Pill tone={bt}>{bl}</Pill></Td>
                    <Td className="capitalize">{String(i.status)}</Td>
                    <Td right>{num(Number(i.expected_visitors))} / {num(Number(i.expected_visitors_stretch))}</Td>
                    <Td right>{inr(Number(i.budget_inr))}</Td>
                    <Td right>{inr(i.cpv)}</Td>
                    <Td right>{Number(i.confidence ?? 0).toFixed(1)}</Td>
                    <Td right className="font-semibold">{inr(i.cw)}</Td>
                    <Td>
                      {linked.length === 0 ? <span className="text-[11.5px] text-ink-3">cross-cutting (no single channel)</span> : linked.map((c) => (
                        <div key={c!.campaign_id} className="flex items-center gap-1.5 text-[11.5px]">
                          <span className="h-2 w-2 rounded-full" style={{ background: campaignColor(c!.campaign_id) }} />
                          <Link href={`/campaigns/${c!.campaign_id}?asOf=${asOf}`} className="hover:underline">{c!.label}</Link>
                          <VerdictBadge status={c!.verdict.status} />
                          <span className="text-ink-2">{num(c!.registrants)} reg · {pct(c!.high_intent_share, 0)} HI{post ? ` · ${inr(c!.cost_per_visitor)}/visitor` : ""}</span>
                        </div>
                      ))}
                    </Td>
                    <Td right>{t ? `${t.open} open / ${t.done} done` : "—"}</Td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </Card>

      {scored.map((i) => (
        <Card key={String(i.id)} className="scroll-mt-20">
          <div id={`i${i.id}`} />
          <CardHeader
            title={<span>#{String(i.rank)} {String(i.name)}</span>}
            subtitle={String(i.concept ?? "")}
            right={<AskCopilot prompt={`How is the "${i.name}" bet tracking against its scale/change/stop rules as of ${asOf}? Use the linked channel data and tell me what evidence is missing.`} label="Check rules" />}
          />
          <div className="grid gap-4 px-4 pb-4 lg:grid-cols-2">
            <div className="space-y-2 text-[12.5px]">
              <p><span className="font-semibold">Why it could work: </span>{String(i.why_it_works ?? "")}</p>
              <p><span className="font-semibold">KPIs: </span>{String(i.kpis ?? "")}</p>
              <p><span className="font-semibold">Test: </span>{String(i.test_plan ?? "")}</p>
              <p><span className="font-semibold">Risks: </span>{String(i.risks ?? "")}</p>
              <p><span className="font-semibold">Dependencies: </span>{String(i.dependencies ?? "")}</p>
              <p className="text-ink-2"><span className="font-semibold text-ink">Evidence: </span>{String(i.evidence ?? "")}</p>
            </div>
            <div className="space-y-2 text-[12.5px]">
              <div className="rounded-lg bg-emerald-50 p-2.5"><span className="font-semibold text-emerald-900">Scale if </span>{String(i.scale_rule ?? "")}</div>
              <div className="rounded-lg bg-amber-50 p-2.5"><span className="font-semibold text-amber-900">Change if </span>{String(i.change_rule ?? "")}</div>
              <div className="rounded-lg bg-red-50 p-2.5"><span className="font-semibold text-red-900">Stop if </span>{String(i.stop_rule ?? "")}</div>
            </div>
          </div>
          <div className="border-t border-line px-4 py-3">
            <InitiativeEditor init={i} owners={owners.map((o) => ({ value: o.owner_id, label: o.name }))} />
          </div>
        </Card>
      ))}

      <Card>
        <CardHeader title="What we deliberately won't do" subtitle="Rejected or deprioritised ideas and the evidence behind each call." />
        <ul className="space-y-2 px-4 pb-4 text-[12.5px]">
          {REJECTED.map(([k, v]) => <li key={k}><span className="font-semibold">{k}.</span> <span className="text-ink-2">{v}</span></li>)}
        </ul>
      </Card>
    </div>
  );
}
