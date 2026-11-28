"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { clsx } from "clsx";
import { updateInitiativeAction } from "@/app/actions";
import { btnCls, inputCls, Notice, type Option } from "./forms";

export function InitiativeEditor({ init, owners }: { init: Record<string, unknown>; owners: Option[] }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [f, setF] = useState({
    status: String(init.status), bet: String(init.bet), owner_id: String(init.owner_id ?? ""),
    expected_visitors: String(init.expected_visitors ?? ""), budget_inr: String(init.budget_inr ?? ""), confidence: String(init.confidence ?? ""),
  });
  const save = () =>
    start(async () => {
      const res = await updateInitiativeAction(Number(init.id), {
        status: f.status, bet: f.bet, owner_id: f.owner_id || null,
        expected_visitors: f.expected_visitors, budget_inr: f.budget_inr, confidence: f.confidence,
      });
      setMsg(res.ok ? { ok: true, text: "Saved — ranking recalculated." } : { ok: false, text: res.error });
      if (res.ok) router.refresh();
    });
  return (
    <div className="grid grid-cols-2 gap-2 lg:grid-cols-7">
      <label className="text-[11px] text-ink-2">Status<select className={clsx(inputCls, "mt-0.5")} value={f.status} onChange={(e) => setF({ ...f, status: e.target.value })}>{["proposed", "testing", "scaling", "paused", "stopped", "done"].map((s) => <option key={s}>{s}</option>)}</select></label>
      <label className="text-[11px] text-ink-2">Bet<select className={clsx(inputCls, "mt-0.5")} value={f.bet} onChange={(e) => setF({ ...f, bet: e.target.value })}>{[["double_down", "Double down"], ["test", "Test"], ["deprioritize", "Deprioritise"], ["reject", "Reject"]].map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select></label>
      <label className="text-[11px] text-ink-2">Owner<select className={clsx(inputCls, "mt-0.5")} value={f.owner_id} onChange={(e) => setF({ ...f, owner_id: e.target.value })}><option value="">—</option>{owners.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}</select></label>
      <label className="text-[11px] text-ink-2">Exp. visitors<input className={clsx(inputCls, "mt-0.5 tabular")} value={f.expected_visitors} onChange={(e) => setF({ ...f, expected_visitors: e.target.value })} /></label>
      <label className="text-[11px] text-ink-2">Budget ₹<input className={clsx(inputCls, "mt-0.5 tabular")} value={f.budget_inr} onChange={(e) => setF({ ...f, budget_inr: e.target.value })} /></label>
      <label className="text-[11px] text-ink-2">Confidence (0–1)<input className={clsx(inputCls, "mt-0.5 tabular")} value={f.confidence} onChange={(e) => setF({ ...f, confidence: e.target.value })} /></label>
      <div className="flex items-end gap-2"><button onClick={save} disabled={pending} className={clsx(btnCls, "bg-accent text-white")}>{pending ? "…" : "Save"}</button></div>
      <div className="col-span-full"><Notice msg={msg} /></div>
    </div>
  );
}
