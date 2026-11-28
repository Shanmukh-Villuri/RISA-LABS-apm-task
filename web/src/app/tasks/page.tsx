import Link from "next/link";
import { Card, CardHeader, PageHeader, Pill } from "@/components/ui";
import { TaskQuickAdd } from "@/components/forms";
import { TaskList } from "@/components/tasks";
import { AskCopilot } from "@/components/shell/AppShell";
import { resolveAsOf } from "@/lib/server";
import { fmtDate } from "@/lib/format";

type SP = { searchParams: Promise<Record<string, string | string[] | undefined>> };

export default async function TasksPage({ searchParams }: SP) {
  const { db, asOf } = await resolveAsOf(searchParams);
  const sp = await searchParams;
  const owner = typeof sp.owner === "string" ? sp.owner : "";
  const status = typeof sp.status === "string" ? sp.status : "open";
  const where: string[] = [];
  const params: unknown[] = [];
  if (owner) { params.push(owner); where.push(`t.owner_id = $${params.length}`); }
  if (status === "open") where.push("t.status <> 'done'");
  else if (status !== "all") { params.push(status); where.push(`t.status = $${params.length}`); }
  const [tasks, owners, campaigns, initiatives, stats] = await Promise.all([
    db.query<Record<string, unknown>>(
      `select t.*, m.name owner_name, c.campaign_name, i.name initiative_name
         from tasks t left join team_members m on m.owner_id = t.owner_id
         left join v_campaigns c on c.campaign_id = t.campaign_id
         left join initiatives i on i.id = t.initiative_id
        ${where.length ? `where ${where.join(" and ")}` : ""}
        order by (t.status = 'done'), case t.priority when 'high' then 0 when 'medium' then 1 else 2 end, t.due_date nulls last, t.id`, params),
    db.query<{ owner_id: string; name: string; role: string }>("select * from team_members order by owner_id"),
    db.query<{ campaign_id: string; campaign_name: string }>("select campaign_id, campaign_name from v_campaigns order by campaign_id"),
    db.query<{ id: number; name: string }>("select id, name from initiatives order by rank"),
    db.query<{ owner_id: string | null; open: number; overdue: number; blocked: number }>(
      `select owner_id, count(*) filter (where status <> 'done')::int open,
              count(*) filter (where status <> 'done' and due_date < $1::date)::int overdue,
              count(*) filter (where status = 'blocked')::int blocked
         from tasks group by owner_id`, [asOf]),
  ]);
  const q = (o: Record<string, string>) => {
    const p = new URLSearchParams({ asOf, ...(owner ? { owner } : {}), ...(status ? { status } : {}), ...o });
    for (const [k, v] of [...p.entries()]) if (!v) p.delete(k);
    return `/tasks?${p.toString()}`;
  };
  const totalOverdue = stats.reduce((s, r) => s + r.overdue, 0);

  return (
    <div className="space-y-4">
      <PageHeader
        title="Tasks"
        description={<>Execution tracker for campaigns and strategy bets. “Overdue” is judged against the selected date ({fmtDate(asOf)}). Tasks the copilot created (after your confirmation) are tagged.</>}
        right={<AskCopilot prompt={`Review our open tasks as of ${asOf}. What is overdue or blocked, who is overloaded, and which tasks matter most for hitting the visitor goal?`} label="Review workload" />}
      />

      <div className="grid gap-3 sm:grid-cols-3 xl:grid-cols-7">
        {owners.filter((o) => ["T03", "T04", "T05", "T06"].includes(o.owner_id) || stats.some((s) => s.owner_id === o.owner_id && s.open)).map((o) => {
          const s = stats.find((x) => x.owner_id === o.owner_id);
          return (
            <Link key={o.owner_id} href={q({ owner: owner === o.owner_id ? "" : o.owner_id })}
              className={`rounded-xl border p-3 ${owner === o.owner_id ? "border-accent bg-accent-soft" : "border-black/10 bg-surface hover:border-black/20"}`}>
              <div className="text-[12.5px] font-semibold">{o.name}</div>
              <div className="truncate text-[11px] text-ink-2" title={o.role}>{o.role}</div>
              <div className="mt-1.5 flex gap-1.5 text-[11px]">
                <Pill>{s?.open ?? 0} open</Pill>
                {s?.overdue ? <Pill tone="red">{s.overdue} overdue</Pill> : null}
                {s?.blocked ? <Pill tone="amber">{s.blocked} blocked</Pill> : null}
              </div>
            </Link>
          );
        })}
      </div>

      <Card>
        <CardHeader
          title={`${tasks.length} task${tasks.length === 1 ? "" : "s"}${owner ? ` for ${owners.find((o) => o.owner_id === owner)?.name}` : ""}`}
          subtitle={totalOverdue ? `${totalOverdue} overdue across the team as of ${fmtDate(asOf)}.` : undefined}
          right={
            <div className="flex gap-1">
              {[["open", "Open"], ["all", "All"], ["blocked", "Blocked"], ["done", "Done"]].map(([v, l]) => (
                <Link key={v} href={q({ status: v })} className={`rounded px-2 py-0.5 text-[11.5px] ${status === v ? "bg-ink text-white" : "bg-slate-100 text-ink-2"}`}>{l}</Link>
              ))}
            </div>
          }
        />
        <div className="px-4 pb-2">
          <TaskList tasks={tasks} owners={owners.map((o) => ({ value: o.owner_id, label: o.name }))} asOf={asOf} />
        </div>
        <div className="border-t border-line px-4 py-3">
          <TaskQuickAdd
            owners={owners.map((o) => ({ value: o.owner_id, label: o.name }))}
            campaigns={campaigns.map((c) => ({ value: c.campaign_id, label: c.campaign_name }))}
            initiatives={initiatives.map((i) => ({ value: String(i.id), label: i.name }))}
            defaults={{ owner_id: owner || undefined }}
          />
        </div>
      </Card>
    </div>
  );
}
