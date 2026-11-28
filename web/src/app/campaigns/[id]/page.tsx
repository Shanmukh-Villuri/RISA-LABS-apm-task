import Link from "next/link";
import { notFound } from "next/navigation";
import { Card, CardHeader, Origin, Pill, Td, Th, VerdictBadge } from "@/components/ui";
import { DailyLines, FunnelChart } from "@/components/charts";
import { CampaignOpsForm, TaskQuickAdd } from "@/components/forms";
import { AskCopilot } from "@/components/shell/AppShell";
import { TaskList } from "@/components/tasks";
import { resolveAsOf } from "@/lib/server";
import { addDays, getAssumptions, getCampaignMetrics, getDailySeries, phaseOf } from "@/lib/metrics";
import { campaignColor, fmtDate, fmtShort, inr, num, pct } from "@/lib/format";

type P = { params: Promise<{ id: string }>; searchParams: Promise<Record<string, string | string[] | undefined>> };

export default async function CampaignDetail({ params, searchParams }: P) {
  const { id } = await params;
  const { db, asOf, event } = await resolveAsOf(searchParams);
  const [campRows] = await Promise.all([db.query<Record<string, string | null>>("select * from v_campaigns where campaign_id = $1", [id])]);
  const c = campRows[0];
  if (!c) notFound();
  const a = await getAssumptions(db);
  const phase = phaseOf(asOf, event);
  const post = phase !== "pre_event";
  const [rows, series, tasks, owners, campaigns, initiatives] = await Promise.all([
    getCampaignMetrics(db, asOf, { assumptions: a, event }),
    getDailySeries(db, asOf),
    db.query<Record<string, unknown>>("select t.*, m.name owner_name from tasks t left join team_members m on m.owner_id = t.owner_id where t.campaign_id = $1 order by (t.status = 'done'), t.due_date nulls last", [id]),
    db.query<{ owner_id: string; name: string }>("select owner_id, name from team_members order by owner_id"),
    db.query<{ campaign_id: string; campaign_name: string }>("select campaign_id, campaign_name from v_campaigns order by campaign_id"),
    db.query<{ id: number; name: string; linked_campaign_ids: string[] }>("select id, name, linked_campaign_ids from initiatives order by rank"),
  ]);
  const m = rows.find((r) => r.campaign_id === id)!;

  // Weekly verdict history (Sundays up to as-of) — how the rules would have judged it over time.
  const sundays: string[] = [];
  for (let d = "2025-01-26"; d <= asOf; d = addDays(d, 7)) sundays.push(d);
  const history = await Promise.all(sundays.map(async (d) => {
    const r = (await getCampaignMetrics(db, d, { assumptions: a, event })).find((x) => x.campaign_id === id)!;
    return { d, v: r.verdict, regs: r.registrants, hi: r.high_intent_share, cphi: r.cost_per_high_intent };
  }));

  // Daily lines for this campaign
  const daily = series.filter((s) => s.campaign_id === id);
  const lines: Record<string, number | string>[] = [];
  let cr = 0, cp = 0;
  const byD = new Map(daily.map((s) => [s.d, s]));
  for (let d = event.history_start; d <= asOf; d = addDays(d, 1)) {
    const s = byD.get(d);
    cr += Number(s?.new_registrants ?? 0);
    cp += Number(s?.new_people ?? 0);
    lines.push({ d, people: cp, registrants: cr });
  }
  const linkedInitiatives = initiatives.filter((i) => (i.linked_campaign_ids ?? []).includes(id));

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <Link href={`/campaigns?asOf=${asOf}`} className="text-[12px] text-accent">← All campaigns</Link>
          <h1 className="mt-1 flex items-center gap-2 text-xl font-semibold tracking-tight">
            <span className="inline-block h-3 w-3 rounded-full" style={{ background: campaignColor(id) }} />
            {c.campaign_name} <span className="text-[13px] font-normal text-ink-2">{id} · {c.channel}</span>
          </h1>
          <p className="mt-1 max-w-3xl text-[12.5px] text-ink-2">
            <span className="font-medium text-ink">Audience:</span> {c.target_audience} · <span className="font-medium text-ink">Objective:</span> {c.objective}
          </p>
          <p className="mt-0.5 text-[12px] text-ink-2">Owner {c.owner_name} · planned {fmtDate(c.planned_start_at)} → {fmtDate(c.planned_end_at)} <Origin kind="fact" /></p>
        </div>
        <div className="flex items-center gap-2">
          <VerdictBadge status={m.verdict.status} />
          <AskCopilot prompt={`Diagnose ${c.campaign_name} (${id}) as of ${asOf}: what is working, what is not, what is the bottleneck, and what should we do next?`} label="Diagnose with copilot" />
        </div>
      </div>

      <div className="grid gap-3 sm:grid-cols-3 xl:grid-cols-6">
        {[
          ["Spend", inr(m.spend_inr), `${pct(m.budget_used, 0)} of ${inr(m.budget_allocation_inr, { compact: true })} allocation`],
          ["Identified people", num(m.identified_people), `${pct(m.high_intent_share, 0)} high-intent`],
          ["Registrants", num(m.registrants), `${pct(m.lead_to_registrant, 0)} of identified`],
          ["₹ / registrant", inr(m.cost_per_registrant), `${inr(m.cost_per_high_intent)} per high-intent`],
          ["Verified visitors", post ? num(m.visitors) : "—", post ? `${pct(m.show_rate, 0)} of registrants` : "after event start"],
          ["₹ / visitor", inr(m.cost_per_visitor), post ? `portfolio flag > ${inr(a.rule_max_cost_per_visitor)}` : "after event start"],
        ].map(([k, v, sub]) => (
          <Card key={k} className="p-3">
            <div className="text-[11.5px] text-ink-2">{k}</div>
            <div className="mt-0.5 text-xl font-semibold tabular">{v}</div>
            <div className="text-[11px] text-ink-2">{sub}</div>
          </Card>
        ))}
      </div>

      <div className="grid gap-4 xl:grid-cols-3">
        <Card className="xl:col-span-2">
          <CardHeader title="Cumulative identified people and registrants" subtitle={`Daily build-up to ${fmtDate(asOf)}.`} />
          <div className="px-2 pb-3"><DailyLines data={lines} lines={[{ key: "people", label: "Identified people", color: "var(--series-1)" }, { key: "registrants", label: "Registrants", color: "var(--series-2)" }]} /></div>
        </Card>
        <Card>
          <CardHeader title="Manage campaign" subtitle="Status and allocation are app-level plan fields; changes are audited and update the scorecard immediately." right={<Origin kind="plan" />} />
          <div className="px-4 pb-4">
            <CampaignOpsForm campaignId={id} status={String(m.status ?? "active")} allocation={m.budget_allocation_inr} notes={c.notes} />
            {linkedInitiatives.length ? (
              <div className="mt-3 border-t border-line pt-2.5 text-[12px] text-ink-2">Strategy bets using this channel: {linkedInitiatives.map((i) => <Link key={i.id} href={`/plan?asOf=${asOf}#i${i.id}`} className="mr-2 font-medium text-accent">{i.name}</Link>)}</div>
            ) : null}
          </div>
        </Card>
      </div>

      <div className="grid gap-4 xl:grid-cols-2">
        <Card>
          <CardHeader title="Campaign funnel" right={<Origin kind="fact" />} />
          <FunnelChart stages={[
            { stage: "Identified external people", value: m.identified_people, note: `${num(m.high_intent_people)} high-intent · ${num(m.opted_out)} opted out (${pct(m.optout_rate)})` },
            { stage: "Registrants", value: m.registrants, rate: `${pct(m.lead_to_registrant, 0)} of identified` },
            { stage: "Confirmed (latest status)", value: m.confirmed, rate: `${pct(m.confirmed_share, 0)} of registrants`, note: `${num(m.cancelled)} cancelled · ${num(m.waitlisted)} waitlisted · ${num(m.interested_only)} never confirmed` },
            { stage: "Verified visitors", value: post ? m.visitors : 0, rate: post ? `${pct(m.show_rate, 0)} of registrants` : "event not started" },
          ]} />
          <div className="mx-4 mb-4 grid grid-cols-3 gap-2 rounded-lg bg-slate-50 p-2.5 text-[11.5px]">
            <div><div className="text-ink-2">Impressions → clicks</div><div className="font-semibold tabular">{num(m.impressions)} → {num(m.clicks)} ({pct(m.ctr, 2)})</div></div>
            <div><div className="text-ink-2">Landing sessions</div><div className="font-semibold tabular">{num(m.landing_page_sessions)}</div></div>
            <div><div className="text-ink-2">Nurture emails sent / opened</div><div className="font-semibold tabular">{num(m.nurture_sent)} / {num(m.nurture_opened)}</div></div>
          </div>
        </Card>

        <Card>
          <CardHeader title="Verdict history (weekly)" subtitle="How the current rules judge this campaign at the end of each week — the early-warning view." />
          <div className="max-h-[360px] overflow-auto">
            <table className="w-full border-collapse">
              <thead><tr><Th>Week ending</Th><Th>Verdict</Th><Th right>Registrants</Th><Th right>High-intent</Th><Th right>₹/high-intent</Th><Th>Why</Th></tr></thead>
              <tbody>
                {history.map((h) => (
                  <tr key={h.d}>
                    <Td>{fmtShort(h.d)}</Td>
                    <Td><VerdictBadge status={h.v.status} /></Td>
                    <Td right>{num(h.regs)}</Td>
                    <Td right>{pct(h.hi, 0)}</Td>
                    <Td right>{inr(h.cphi)}</Td>
                    <Td className="min-w-[260px] text-[11.5px] text-ink-2">{h.v.reasons.join(" ")}</Td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      </div>

      <Card>
        <CardHeader title="Tasks for this campaign" right={<Pill>{tasks.filter((t) => t.status !== "done").length} open</Pill>} />
        <div className="px-4 pb-4">
          <TaskList tasks={tasks} owners={owners.map((o) => ({ value: o.owner_id, label: o.name }))} asOf={asOf} compact />
          <div className="mt-3 border-t border-line pt-3">
            <TaskQuickAdd
              owners={owners.map((o) => ({ value: o.owner_id, label: o.name }))}
              campaigns={campaigns.map((x) => ({ value: x.campaign_id, label: x.campaign_name }))}
              initiatives={initiatives.map((i) => ({ value: String(i.id), label: i.name }))}
              defaults={{ campaign_id: id, owner_id: c.owner_id ?? undefined }}
            />
          </div>
        </div>
      </Card>
    </div>
  );
}
