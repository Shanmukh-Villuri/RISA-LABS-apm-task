import Link from "next/link";
import { Card, CardHeader, Meter, Origin, PageHeader, Pill, VerdictBadge } from "@/components/ui";
import { CumulativeChart, FunnelChart, WeeklyStackChart, type CumPoint } from "@/components/charts";
import { AskCopilot } from "@/components/shell/AppShell";
import { resolveAsOf } from "@/lib/server";
import {
  addDays, daysBetween, findBottlenecks, getCampaignMetrics, getDailySeries, getDataQuality, getOverview, getTotals, paceShare,
} from "@/lib/metrics";
import { fmtDate, inr, num, pct, signed } from "@/lib/format";

type SP = { searchParams: Promise<Record<string, string | string[] | undefined>> };

export default async function OverviewPage({ searchParams }: SP) {
  const { db, asOf, event } = await resolveAsOf(searchParams);
  const weekAgo = addDays(asOf, -7);
  const [o, prev, series, campaigns, dq, targetVersions, taskStats] = await Promise.all([
    getOverview(db, asOf),
    getTotals(db, weekAgo),
    getDailySeries(db, asOf),
    getCampaignMetrics(db, asOf),
    getDataQuality(db, asOf),
    db.query<{ effective_at: string; registration_goal: number; target_version: string; unique_external_visitors_goal: number; marketing_budget_inr: number }>(
      "select effective_at, registration_goal, target_version, unique_external_visitors_goal, marketing_budget_inr from src_targets order by effective_at"),
    db.query<{ open: number; overdue: number }>(
      "select count(*) filter (where status <> 'done')::int open, count(*) filter (where status <> 'done' and due_date < $1::date)::int overdue from tasks", [asOf]),
  ]);
  const t = o.totals;
  const tg = o.targets;
  const post = o.phase !== "pre_event";

  // ---- cumulative series with pace + goal-in-force
  const eventDay = event.event_starts_at.slice(0, 10);
  const byDay = new Map<string, { r: number; v: number }>();
  for (const s of series) {
    const cur = byDay.get(s.d) ?? { r: 0, v: 0 };
    cur.r += Number(s.new_registrants);
    cur.v += Number(s.new_visitors);
    byDay.set(s.d, cur);
  }
  const cum: CumPoint[] = [];
  let r = 0, v = 0;
  for (let d = event.history_start; d <= asOf; d = addDays(d, 1)) {
    const x = byDay.get(d);
    r += x?.r ?? 0;
    v += x?.v ?? 0;
    const goalRow = [...targetVersions].reverse().find((g) => g.effective_at.slice(0, 10) <= d);
    const week = 12 - daysBetween(d, eventDay) / 7;
    cum.push({
      d, registrants: r, visitors: v,
      goal: goalRow?.registration_goal ?? null,
      expected: goalRow && d <= eventDay ? Math.round(goalRow.registration_goal * paceShare(week)) : null,
    });
  }

  // ---- weekly spend by campaign
  const named = campaigns.filter((c) => c.campaign_id);
  const weekly = new Map<string, Record<string, number | string>>();
  for (const s of series) {
    if (!s.campaign_id) continue;
    const dt = new Date(`${s.d}T00:00:00Z`);
    const monday = addDays(s.d, -((dt.getUTCDay() + 6) % 7));
    const row = weekly.get(monday) ?? { week: monday };
    row[s.campaign_id] = Number(row[s.campaign_id] ?? 0) + Number(s.spend_inr);
    weekly.set(monday, row);
  }
  const weeklyRows = [...weekly.values()].sort((a, b) => String(a.week).localeCompare(String(b.week)));

  const flagged = named.filter((c) => c.verdict.status === "STOP" || c.verdict.status === "FIX");
  const scaling = named.filter((c) => c.verdict.status === "SCALE");
  const bottlenecks = findBottlenecks(campaigns, t, o.phase).slice(0, 3);

  const tiles = [
    { label: "Identified external people", value: t.identified_people, goal: tg?.identified_external_people_goal, prog: o.progress.identified_people, d: t.identified_people - prev.identified_people, pace: null as number | null },
    { label: "Registrants (distinct people)", value: t.registrants, goal: tg?.registration_goal, prog: o.progress.registrants, d: t.registrants - prev.registrants, pace: o.phase === "pre_event" ? o.pace.expected_share_of_final : null },
    { label: "Confirmed now (latest status)", value: t.confirmed, goal: null, prog: null, d: t.confirmed - prev.confirmed, pace: null },
    { label: "Verified external visitors", value: t.visitors, goal: tg?.unique_external_visitors_goal, prog: o.progress.visitors, d: t.visitors - prev.visitors, pace: null },
  ];

  const phaseLabel = { pre_event: `Pre-event · ${o.days_to_event} days to go`, event_live: "Event live", post_event: "Post-event" }[o.phase];

  return (
    <div className="space-y-4">
      <PageHeader
        title="Overview"
        description={<>Full funnel against the target plan in force on {fmtDate(asOf)}. Every number is computed live from the source tables (deduplicated, latest-state, external people only).</>}
        right={
          <div className="flex flex-wrap items-center gap-2">
            <Pill tone={o.phase === "pre_event" ? "blue" : o.phase === "event_live" ? "amber" : "slate"}>{phaseLabel}</Pill>
            {tg ? <Pill tone="violet">Targets: {tg.target_version} (from {fmtDate(tg.effective_at)})</Pill> : <Pill tone="red">No target in force</Pill>}
            <AskCopilot prompt={`Give me a status summary as of ${asOf}: where are we vs targets, what is the biggest risk, and what should we do this week?`} label="Summarise status" />
          </div>
        }
      />

      {/* KPI tiles */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-5">
        {tiles.map((k) => (
          <Card key={k.label} className="p-3.5">
            <div className="text-[11.5px] text-ink-2">{k.label}</div>
            <div className="mt-1 flex items-baseline gap-2">
              <span className="text-2xl font-semibold tracking-tight">{num(k.value)}</span>
              <span className={`text-[11.5px] tabular ${k.d > 0 ? "text-good-ink" : "text-ink-3"}`}>{signed(k.d)} 7d</span>
            </div>
            {k.goal ? (
              <div className="mt-2 space-y-1">
                <Meter value={k.prog} marker={k.pace} />
                <div className="flex justify-between text-[11px] text-ink-2"><span>{pct(k.prog, 0)} of {num(k.goal)}</span>{k.pace !== null ? <span>pace {pct(k.pace, 0)}</span> : null}</div>
              </div>
            ) : (
              <div className="mt-2 text-[11px] text-ink-2">{pct(o.rates.registrant_to_confirmed, 0)} of registrants · {num(t.cancelled)} cancelled · {num(t.waitlisted)} waitlisted</div>
            )}
          </Card>
        ))}
        <Card className="p-3.5">
          <div className="text-[11.5px] text-ink-2">Marketing spend (net)</div>
          <div className="mt-1 flex items-baseline gap-2">
            <span className="text-2xl font-semibold tracking-tight">{inr(t.spend_inr, { compact: true })}</span>
            <span className="text-[11.5px] tabular text-ink-3">{signed(t.spend_inr - prev.spend_inr)} 7d</span>
          </div>
          <div className="mt-2 space-y-1">
            <Meter value={o.progress.budget_used} />
            <div className="flex justify-between text-[11px] text-ink-2"><span>{pct(o.progress.budget_used, 0)} of {inr(tg?.marketing_budget_inr, { compact: true })}</span><span>{post ? `${inr(o.rates.cost_per_visitor)}/visitor` : `${inr(o.rates.cost_per_registrant)}/reg`}</span></div>
          </div>
        </Card>
      </div>

      <div className="grid gap-4 xl:grid-cols-3">
        <Card className="xl:col-span-2">
          <CardHeader title="Registrations vs the goal in force" subtitle="Cumulative distinct registrants. The goal steps up when the revised plan takes effect; the grey line is the planning pace curve (2025 registration shape)." right={<Origin kind="derived" />} />
          <div className="px-2 pb-3"><CumulativeChart data={cum} showVisitors={post} /></div>
        </Card>

        <Card>
          <CardHeader title={post ? "Outcome" : "Projected outcome"} subtitle={o.projection.method} right={<Origin kind={post ? "fact" : "assumption"} />} />
          <div className="space-y-3 px-4 pb-4">
            <div>
              <div className="text-[11.5px] text-ink-2">{post ? "Verified external visitors" : "Projected verified visitors"}</div>
              <div className="flex items-baseline gap-2">
                <span className="text-3xl font-semibold tracking-tight">{num(o.projection.projected_visitors)}</span>
                {tg ? <span className="text-[12px] text-ink-2">vs goal {num(tg.unique_external_visitors_goal)} ({pct(o.projection.projected_vs_visitor_goal, 0)})</span> : null}
              </div>
            </div>
            <dl className="grid grid-cols-2 gap-x-3 gap-y-2 text-[12px]">
              <dt className="text-ink-2">{post ? "Registrants" : "Projected registrants"}</dt><dd className="text-right tabular">{num(o.projection.projected_registrants)}</dd>
              <dt className="text-ink-2">{post ? "Confirmed (latest)" : "Projected confirmed"}</dt><dd className="text-right tabular">{num(o.projection.projected_confirmed)}</dd>
              <dt className="text-ink-2">{post ? "Spend" : "Projected spend"}</dt><dd className="text-right tabular">{inr(o.projection.projected_spend)} <span className="text-ink-3">({pct(o.projection.projected_vs_budget, 0)})</span></dd>
              {!post ? (<>
                <dt className="text-ink-2">Run-rate ({o.projection.window_days}d)</dt><dd className="text-right tabular">{num(o.projection.registrant_run_rate_per_day, 1)} reg/day</dd>
                <dt className="text-ink-2">Needed to hit goal</dt><dd className="text-right tabular">{o.projection.required_registrants_per_day === null ? "—" : `${num(o.projection.required_registrants_per_day, 1)} reg/day`}</dd>
                <dt className="text-ink-2">Vs plan pace</dt><dd className="text-right tabular">{pct(o.pace.registrants_vs_pace, 0)} (week {o.pace.campaign_week})</dd>
              </>) : (<>
                <dt className="text-ink-2">Walk-ins (no registration)</dt><dd className="text-right tabular">{num(t.walk_in_visitors)}</dd>
                <dt className="text-ink-2">Registrant → visitor</dt><dd className="text-right tabular">{pct(o.rates.registrant_to_visitor)}</dd>
                <dt className="text-ink-2">Came both days</dt><dd className="text-right tabular">{num(t.two_day_visitors)}</dd>
              </>)}
            </dl>
            {o.projection.assumptions_used.length ? (
              <div className="rounded-md bg-amber-50 px-2.5 py-1.5 text-[11px] text-amber-900">Assumptions: {o.projection.assumptions_used.join(" · ")} — <Link className="underline" href={`/settings?asOf=${asOf}`}>edit</Link></div>
            ) : null}
          </div>
        </Card>
      </div>

      <div className="grid gap-4 xl:grid-cols-2">
        <Card>
          <CardHeader title="Growth funnel" subtitle="Anonymous platform events are counted separately from identified people — they are not distinct humans." right={<Origin kind="fact" />} />
          <div className="mx-4 mb-3 grid grid-cols-4 gap-2 rounded-lg bg-slate-50 p-2.5 text-[11.5px]">
            <div><div className="text-ink-2">Impressions</div><div className="font-semibold tabular">{num(t.impressions)}</div></div>
            <div><div className="text-ink-2">Clicks</div><div className="font-semibold tabular">{num(t.clicks)} <span className="font-normal text-ink-3">{pct(o.rates.ctr, 2)}</span></div></div>
            <div><div className="text-ink-2">Landing sessions</div><div className="font-semibold tabular">{num(t.landing_page_sessions)}</div></div>
            <div><div className="text-ink-2">Form starts</div><div className="font-semibold tabular">{num(t.anon_registration_starts)}</div></div>
          </div>
          <FunnelChart stages={[
            { stage: "Identified external people", value: t.identified_people, note: `${num(t.high_intent_people)} high-intent (brochure / question) — ${pct(o.rates.high_intent_share, 0)}` },
            { stage: "Registrants", value: t.registrants, rate: `${pct(o.rates.lead_to_registrant, 0)} of identified` },
            { stage: "Confirmed (latest status)", value: t.confirmed, rate: `${pct(o.rates.registrant_to_confirmed, 0)} of registrants`, note: `${num(t.cancelled)} cancelled · ${num(t.waitlisted)} waitlisted · ${num(t.interested_only)} never confirmed` },
            { stage: "Verified external visitors", value: t.visitors, rate: post ? `${pct(o.rates.registrant_to_visitor, 0)} of registrants` : "event not started", note: post ? `${num(t.registered_visitors)} registered + ${num(t.walk_in_visitors)} walk-ins` : undefined },
          ]} />
        </Card>

        <Card>
          <CardHeader title="What needs attention" subtitle="Campaign verdicts from the scale / fix / stop rules, and the weakest funnel stage per campaign." right={<Link href={`/campaigns?asOf=${asOf}`} className="text-[12px] font-medium text-accent">All campaigns →</Link>} />
          <div className="space-y-3 px-4 pb-4">
            {flagged.length === 0 && scaling.length === 0 ? <p className="text-[12px] text-ink-2">No campaign has enough registrants for a verdict yet.</p> : null}
            {flagged.map((c) => (
              <div key={c.campaign_id} className="flex items-start gap-2.5 rounded-lg border border-black/10 p-2.5">
                <VerdictBadge status={c.verdict.status} />
                <div className="min-w-0 flex-1">
                  <Link href={`/campaigns/${c.campaign_id}?asOf=${asOf}`} className="text-[12.5px] font-semibold hover:underline">{c.label}</Link>
                  <div className="text-[11.5px] text-ink-2">{c.verdict.reasons.join(" ")}</div>
                </div>
                <AskCopilot prompt={`Why is ${c.label} flagged ${c.verdict.status} as of ${asOf}, and what should we do about it?`} label="Why?" />
              </div>
            ))}
            {scaling.length ? (
              <div className="text-[12px] text-ink-2"><VerdictBadge status="SCALE" /> <span className="ml-1">{scaling.map((c) => c.label).join(", ")}</span></div>
            ) : null}
            {bottlenecks.length ? (
              <div className="border-t border-line pt-2.5">
                <div className="mb-1 text-[11.5px] font-semibold text-ink-2">Biggest funnel gaps vs portfolio</div>
                <ul className="space-y-1 text-[12px]">
                  {bottlenecks.map((b) => (
                    <li key={b.campaign_id}><span className="font-medium">{b.label}</span>: {b.stage} {pct(b.campaign_rate, 0)} vs {pct(b.portfolio_rate, 0)} portfolio ({pct(b.gap, 0)})</li>
                  ))}
                </ul>
              </div>
            ) : null}
            <div className="flex items-center gap-2 border-t border-line pt-2.5 text-[12px]">
              <Link href={`/tasks?asOf=${asOf}`} className="font-medium text-accent">{taskStats[0].open} open tasks</Link>
              {taskStats[0].overdue ? <Pill tone="red">{taskStats[0].overdue} overdue as of {fmtDate(asOf)}</Pill> : null}
            </div>
          </div>
        </Card>
      </div>

      <div className="grid gap-4 xl:grid-cols-3">
        <Card className="xl:col-span-2">
          <CardHeader title="Weekly net marketing spend by campaign" subtitle="Posted ledger amounts (debits less vendor credits), weeks starting Monday." right={<Origin kind="fact" />} />
          <div className="px-2 pb-3"><WeeklyStackChart data={weeklyRows} campaigns={named.map((c) => ({ id: c.campaign_id!, label: c.label }))} /></div>
        </Card>
        <Card>
          <CardHeader title="Data handling" subtitle="What the metrics excluded or de-duplicated as of this date — so the numbers can be audited." right={<Link href={`/data?asOf=${asOf}`} className="text-[12px] font-medium text-accent">Data →</Link>} />
          <DataQuality dq={dq} manualOnly={t.manual_only_visitors} />
        </Card>
      </div>
    </div>
  );
}

function DataQuality({ dq, manualOnly }: { dq: Record<string, unknown>; manualOnly: number }) {
  const dup = (dq.duplicate_rows_removed ?? {}) as Record<string, number>;
  const nonExt = (dq.non_external_people ?? {}) as Record<string, number>;
  const attempts = (dq.checkin_attempts_by_outcome ?? {}) as Record<string, number>;
  const rows: [string, string][] = [
    ["Import-retry duplicates removed", Object.entries(dup).filter(([, n]) => n > 0).map(([k, n]) => `${n} ${k.replace("_", " ")}`).join(", ") || "none"],
    ["Internal / staff / test people excluded", Object.entries(nonExt).map(([k, n]) => `${n} ${k}`).join(", ") || "none"],
    ["Their admissions excluded", String(dq.non_external_admissions ?? 0)],
    ["Check-in attempts not counted", Object.entries(attempts).filter(([k]) => k !== "admitted/verified").map(([k, n]) => `${n} ${k}`).join(", ") || "none"],
    ["Repeat admissions of the same visitor", String(dq.repeat_admissions_same_person ?? 0)],
    ["Visitors recorded only by manual desk", String(manualOnly)],
    ["Vendor credits (negative spend rows)", `${dq.negative_spend_rows ?? 0} rows, ${inr(Number(dq.negative_spend_total_inr ?? 0))}`],
    ["Re-confirmed after a cancellation", String(dq.reconfirmed_after_cancel ?? 0)],
    ["Names shared by different people", String(dq.people_sharing_a_name ?? 0)],
  ];
  return (
    <dl className="space-y-1.5 px-4 pb-4 text-[12px]">
      {rows.map(([k, v]) => (
        <div key={k} className="flex justify-between gap-3"><dt className="text-ink-2">{k}</dt><dd className="text-right tabular">{v}</dd></div>
      ))}
    </dl>
  );
}
