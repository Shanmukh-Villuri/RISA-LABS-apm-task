"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { clsx } from "clsx";
import { Sparkles, Trash2 } from "lucide-react";
import { deleteTaskAction, updateTaskAction } from "@/app/actions";
import type { Option } from "./forms";

type Task = Record<string, unknown>;

const STATUS: { v: string; label: string; cls: string }[] = [
  { v: "todo", label: "To do", cls: "bg-slate-100 text-slate-700" },
  { v: "in_progress", label: "In progress", cls: "bg-blue-50 text-blue-800" },
  { v: "blocked", label: "Blocked", cls: "bg-red-50 text-red-800" },
  { v: "done", label: "Done", cls: "bg-emerald-50 text-emerald-800" },
];

export function TaskList({ tasks, owners, asOf, compact }: { tasks: Task[]; owners: Option[]; asOf: string; compact?: boolean }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [err, setErr] = useState<string | null>(null);
  const patch = (id: number, p: Record<string, unknown>) =>
    start(async () => {
      const res = await updateTaskAction(id, p);
      if (!res.ok) setErr(res.error);
      else {
        setErr(null);
        router.refresh();
      }
    });
  const remove = (id: number) =>
    start(async () => {
      if (!confirm("Delete this task?")) return;
      const res = await deleteTaskAction(id);
      if (!res.ok) setErr(res.error);
      else router.refresh();
    });

  if (!tasks.length) return <p className="py-3 text-[12.5px] text-ink-2">No tasks yet.</p>;
  return (
    <div className={clsx(pending && "opacity-60")}>
      {err ? <div className="mb-2 rounded bg-red-50 px-2 py-1 text-[12px] text-red-800">{err}</div> : null}
      <div className="divide-y divide-line">
        {tasks.map((t) => {
          const id = Number(t.id);
          const overdue = t.status !== "done" && t.due_date && String(t.due_date) < asOf;
          return (
            <div key={id} className="flex flex-wrap items-start gap-x-3 gap-y-1.5 py-2.5">
              <select
                value={String(t.status)} onChange={(e) => patch(id, { status: e.target.value })}
                className={clsx("rounded-md border-0 px-1.5 py-1 text-[11.5px] font-semibold", STATUS.find((s) => s.v === t.status)?.cls)}
                aria-label="Status">
                {STATUS.map((s) => <option key={s.v} value={s.v}>{s.label}</option>)}
              </select>
              <div className="min-w-[220px] flex-1">
                <div className={clsx("text-[13px] font-medium", t.status === "done" && "text-ink-3 line-through")}>
                  {String(t.title)}
                  {t.source === "copilot" ? <span className="ml-1.5 inline-flex items-center gap-0.5 rounded bg-violet-50 px-1 py-px align-middle text-[10.5px] font-medium text-violet-800"><Sparkles size={10} /> copilot</span> : null}
                  <span className={clsx("ml-1.5 rounded px-1 py-px align-middle text-[10.5px]", t.priority === "high" ? "bg-red-50 text-red-800" : t.priority === "low" ? "bg-slate-50 text-slate-500" : "bg-amber-50 text-amber-800")}>{String(t.priority)}</span>
                </div>
                {t.description && !compact ? <div className="text-[12px] text-ink-2">{String(t.description)}</div> : null}
                {t.evidence ? <div className="text-[11.5px] italic text-ink-2">Evidence: {String(t.evidence)}</div> : null}
                <div className="mt-0.5 flex flex-wrap gap-x-3 text-[11.5px] text-ink-2">
                  {t.campaign_id && !compact ? <Link href={`/campaigns/${t.campaign_id}?asOf=${asOf}`} className="text-accent">{String(t.campaign_name ?? t.campaign_id)}</Link> : null}
                  {t.initiative_name ? <span>Bet: {String(t.initiative_name)}</span> : null}
                  <span>#{id}</span>
                </div>
              </div>
              <select value={String(t.owner_id ?? "")} onChange={(e) => patch(id, { owner_id: e.target.value || null })}
                className="rounded-md border border-black/10 bg-white px-1.5 py-1 text-[12px]" aria-label="Owner">
                <option value="">Unassigned</option>
                {owners.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
              </select>
              <input type="date" value={t.due_date ? String(t.due_date).slice(0, 10) : ""} onChange={(e) => patch(id, { due_date: e.target.value || null })}
                className={clsx("rounded-md border px-1.5 py-1 text-[12px] tabular", overdue ? "border-red-300 bg-red-50 text-red-800" : "border-black/10 bg-white")} aria-label="Due date" title={overdue ? `Overdue as of ${asOf}` : undefined} />
              <button onClick={() => remove(id)} className="rounded p-1 text-ink-3 hover:bg-red-50 hover:text-red-700" aria-label="Delete task"><Trash2 size={14} /></button>
            </div>
          );
        })}
      </div>
    </div>
  );
}
