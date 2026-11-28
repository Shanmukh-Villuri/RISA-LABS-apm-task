"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { clsx } from "clsx";
import { createTaskAction, updateCampaignOpsAction } from "@/app/actions";

export const inputCls = "w-full rounded-md border border-black/15 bg-white px-2 py-1.5 text-[12.5px] outline-none focus:border-accent focus:ring-2 focus:ring-accent/20";
export const btnCls = "inline-flex items-center justify-center gap-1 rounded-md px-3 py-1.5 text-[12.5px] font-semibold disabled:opacity-50";

export function Notice({ msg }: { msg: { ok: boolean; text: string } | null }) {
  if (!msg) return null;
  return <div className={clsx("rounded-md px-2.5 py-1.5 text-[12px]", msg.ok ? "bg-emerald-50 text-emerald-800" : "bg-red-50 text-red-800")}>{msg.text}</div>;
}

export function CampaignOpsForm({ campaignId, status, allocation, notes }: { campaignId: string; status: string; allocation: number | null; notes: string | null }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [form, setForm] = useState({ status, allocation: allocation === null ? "" : String(allocation), notes: notes ?? "" });
  const save = () =>
    start(async () => {
      const res = await updateCampaignOpsAction(campaignId, {
        status: form.status,
        budget_allocation_inr: form.allocation === "" ? null : Number(form.allocation),
        notes: form.notes,
      });
      setMsg(res.ok ? { ok: true, text: "Saved. Analytics updated." } : { ok: false, text: res.error });
      if (res.ok) router.refresh();
    });
  return (
    <div className="space-y-2.5">
      <label className="block text-[11.5px] font-medium text-ink-2">Run status
        <select className={clsx(inputCls, "mt-1")} value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value })}>
          {["planned", "active", "paused", "scaling", "stopped", "completed"].map((s) => <option key={s} value={s}>{s}</option>)}
        </select>
      </label>
      <label className="block text-[11.5px] font-medium text-ink-2">Budget allocation (₹, plan value)
        <input className={clsx(inputCls, "mt-1 tabular")} inputMode="numeric" value={form.allocation} onChange={(e) => setForm({ ...form, allocation: e.target.value.replace(/[^\d]/g, "") })} />
      </label>
      <label className="block text-[11.5px] font-medium text-ink-2">Notes
        <textarea className={clsx(inputCls, "mt-1")} rows={2} value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} />
      </label>
      <div className="flex items-center gap-2">
        <button onClick={save} disabled={pending} className={clsx(btnCls, "bg-accent text-white")}>{pending ? "Saving…" : "Save"}</button>
        <Notice msg={msg} />
      </div>
    </div>
  );
}

export interface Option { value: string; label: string }

export function TaskQuickAdd({ owners, campaigns, initiatives, defaults }: {
  owners: Option[]; campaigns: Option[]; initiatives?: Option[]; defaults?: { campaign_id?: string; owner_id?: string; initiative_id?: string; due_date?: string };
}) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const empty = { title: "", description: "", owner_id: defaults?.owner_id ?? "", campaign_id: defaults?.campaign_id ?? "", initiative_id: defaults?.initiative_id ?? "", due_date: defaults?.due_date ?? "", priority: "medium" };
  const [f, setF] = useState(empty);
  const submit = () =>
    start(async () => {
      const res = await createTaskAction({
        title: f.title, description: f.description || null, owner_id: f.owner_id || null, campaign_id: f.campaign_id || null,
        initiative_id: f.initiative_id ? Number(f.initiative_id) : null, due_date: f.due_date || null, priority: f.priority,
      });
      if (res.ok) {
        setF(empty);
        setMsg({ ok: true, text: "Task created." });
        router.refresh();
      } else setMsg({ ok: false, text: res.error });
    });
  return (
    <div className="space-y-2">
      <input className={inputCls} placeholder="New task title…" value={f.title} onChange={(e) => setF({ ...f, title: e.target.value })} onKeyDown={(e) => e.key === "Enter" && f.title && submit()} />
      <div className="grid grid-cols-2 gap-2 lg:grid-cols-5">
        <select className={inputCls} value={f.owner_id} onChange={(e) => setF({ ...f, owner_id: e.target.value })} aria-label="Owner">
          <option value="">Owner…</option>{owners.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
        </select>
        <select className={inputCls} value={f.campaign_id} onChange={(e) => setF({ ...f, campaign_id: e.target.value })} aria-label="Campaign">
          <option value="">No campaign</option>{campaigns.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
        </select>
        {initiatives ? (
          <select className={inputCls} value={f.initiative_id} onChange={(e) => setF({ ...f, initiative_id: e.target.value })} aria-label="Initiative">
            <option value="">No initiative</option>{initiatives.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
          </select>
        ) : null}
        <input type="date" className={inputCls} value={f.due_date} onChange={(e) => setF({ ...f, due_date: e.target.value })} aria-label="Due date" />
        <select className={inputCls} value={f.priority} onChange={(e) => setF({ ...f, priority: e.target.value })} aria-label="Priority">
          <option value="high">High</option><option value="medium">Medium</option><option value="low">Low</option>
        </select>
      </div>
      <div className="flex items-center gap-2">
        <button disabled={pending || !f.title} onClick={submit} className={clsx(btnCls, "bg-ink text-white")}>{pending ? "Adding…" : "Add task"}</button>
        <Notice msg={msg} />
      </div>
    </div>
  );
}
