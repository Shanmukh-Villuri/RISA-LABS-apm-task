import { Card, CardHeader, Origin, PageHeader } from "@/components/ui";
import { AssumptionRow, ResetButtons } from "@/components/admin";
import { resolveAsOf } from "@/lib/server";
import { fmtDate } from "@/lib/format";

type SP = { searchParams: Promise<Record<string, string | string[] | undefined>> };

const GROUPS: [string, string, (k: string) => boolean][] = [
  ["Projection assumptions", "Used only for pre-event projections of visitors and spend.", (k) => ["show_rate_confirmed", "walk_ins_expected", "pace_window_days"].includes(k)],
  ["Decision rules — leading indicators", "Evaluated on every campaign at the selected date. Two flags → STOP, one → FIX; SCALE needs both scale thresholds. Backtested on 2025 (analysis/backtest_rules.py).", (k) => k.startsWith("rule_") && !["rule_min_show_rate", "rule_max_cost_per_visitor"].includes(k)],
  ["Decision rules — outcomes (after the event starts)", "Added to the leading indicators once verified check-ins exist.", (k) => ["rule_min_show_rate", "rule_max_cost_per_visitor"].includes(k)],
  ["Simulator", "Reallocation what-if settings.", (k) => k.startsWith("sim_")],
];

export default async function SettingsPage({ searchParams }: SP) {
  const { db } = await resolveAsOf(searchParams);
  const rows = await db.query<{ key: string; value: number; label: string; unit: string | null; rationale: string; updated_at: string }>("select * from assumptions order by key");
  return (
    <div className="space-y-4">
      <PageHeader
        title="Assumptions & decision rules"
        description={<>Everything on this page is an <b>assumption</b> or a <b>threshold we chose</b> — not source data. Changing a value immediately re-scores every campaign, the projections and the copilot&apos;s answers. Every change is written to the audit log.</>}
        right={<Origin kind="assumption" />}
      />
      {GROUPS.map(([title, sub, f]) => (
        <Card key={title}>
          <CardHeader title={title} subtitle={sub} />
          <div className="divide-y divide-line">
            {rows.filter((r) => f(r.key)).map((r) => (
              <div key={r.key} className="grid gap-2 px-4 py-3 md:grid-cols-[1fr_260px]">
                <div>
                  <div className="text-[13px] font-medium">{r.label}</div>
                  <div className="text-[11.5px] text-ink-2">{r.rationale}</div>
                  <div className="mt-0.5 font-mono text-[10.5px] text-ink-3">{r.key} · updated {fmtDate(String(r.updated_at).slice(0, 10))}</div>
                </div>
                <AssumptionRow k={r.key} value={Number(r.value)} unit={r.unit} />
              </div>
            ))}
          </div>
        </Card>
      ))}
      <Card>
        <CardHeader title="Reset" subtitle="Source data and plan data reset independently." />
        <div className="px-4 pb-4"><ResetButtons /></div>
      </Card>
    </div>
  );
}
