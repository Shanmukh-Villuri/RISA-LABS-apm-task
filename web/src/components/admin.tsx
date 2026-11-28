"use client";

import { Fragment, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { clsx } from "clsx";
import { Pencil, Plus, RotateCcw, Trash2, X } from "lucide-react";
import {
  deleteSourceRowAction, insertSourceRowAction, resetAppDataAction, resetSourceDataAction, updateAssumptionAction, updateSourceRowAction,
} from "@/app/actions";
import type { TableMeta } from "@/lib/schema";
import { btnCls, inputCls, Notice } from "./forms";

// ------------------------------------------------------------------ assumptions
export function AssumptionRow({ k, value, unit }: { k: string; value: number; unit: string | null }) {
  const router = useRouter();
  const [v, setV] = useState(String(value));
  const [pending, start] = useTransition();
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const dirty = Number(v) !== value;
  const save = () =>
    start(async () => {
      const res = await updateAssumptionAction(k, Number(v));
      setMsg(res.ok ? { ok: true, text: "Saved — verdicts and projections recalculated." } : { ok: false, text: res.error });
      if (res.ok) router.refresh();
    });
  return (
    <div className="flex flex-wrap items-center gap-2">
      <input className={clsx(inputCls, "w-28 tabular")} value={v} onChange={(e) => setV(e.target.value)} aria-label={k} />
      <span className="text-[11.5px] text-ink-2">{unit}</span>
      {dirty ? <button onClick={save} disabled={pending} className={clsx(btnCls, "bg-accent py-1 text-white")}>{pending ? "…" : "Save"}</button> : null}
      <Notice msg={msg} />
    </div>
  );
}

export function ResetButtons() {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const go = (which: "source" | "app") =>
    start(async () => {
      const label = which === "source" ? "Reset ALL source tables to the original workbook? Your data edits will be lost." : "Restore demo plan data (tasks, initiatives, allocations, assumptions)? Your tasks and settings will be lost.";
      if (!confirm(label)) return;
      const res = which === "source" ? await resetSourceDataAction() : await resetAppDataAction();
      setMsg(res.ok ? { ok: true, text: which === "source" ? "Source data restored to the original workbook." : "Demo plan data restored." } : { ok: false, text: res.error });
      if (res.ok) router.refresh();
    });
  return (
    <div className="flex flex-wrap items-center gap-2">
      <button onClick={() => go("source")} disabled={pending} className={clsx(btnCls, "border border-red-300 bg-red-50 text-red-800")}><RotateCcw size={13} /> Reset source data to original</button>
      <button onClick={() => go("app")} disabled={pending} className={clsx(btnCls, "border border-black/15 bg-white text-ink")}><RotateCcw size={13} /> Restore demo plan data</button>
      <Notice msg={msg} />
    </div>
  );
}

// ------------------------------------------------------------------ source data grid
export function DataGrid({ meta, rows, dupKeys }: { meta: TableMeta; rows: Record<string, unknown>[]; dupKeys: string[] }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [editing, setEditing] = useState<number | null>(null);
  const [draft, setDraft] = useState<Record<string, string>>({});
  const [adding, setAdding] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const cols = meta.columns;
  const show = (v: unknown) => (v === null || v === undefined ? "" : String(v));

  const beginEdit = (r: Record<string, unknown>) => {
    setEditing(Number(r.row_id));
    setDraft(Object.fromEntries(cols.map((c) => [c.name, show(r[c.name])])));
    setMsg(null);
  };
  const saveEdit = (r: Record<string, unknown>) =>
    start(async () => {
      const changed = Object.fromEntries(Object.entries(draft).filter(([k, v]) => v !== show(r[k])));
      if (!Object.keys(changed).length) { setEditing(null); return; }
      const res = await updateSourceRowAction(meta.table, Number(r.row_id), changed);
      if (res.ok) {
        const n = (res.data as { updated: number }).updated;
        setMsg({ ok: true, text: `Saved${n > 1 ? ` (${n} import copies kept identical)` : ""}. All analytics now use the new value.` });
        setEditing(null);
        router.refresh();
      } else setMsg({ ok: false, text: res.error });
    });
  const remove = (r: Record<string, unknown>) =>
    start(async () => {
      if (!confirm(`Delete ${meta.key} = ${r[meta.key]}?`)) return;
      const res = await deleteSourceRowAction(meta.table, Number(r.row_id));
      setMsg(res.ok ? { ok: true, text: "Deleted." } : { ok: false, text: res.error });
      if (res.ok) router.refresh();
    });
  const add = () =>
    start(async () => {
      const res = await insertSourceRowAction(meta.table, draft);
      if (res.ok) {
        setMsg({ ok: true, text: "Row added. Analytics updated." });
        setAdding(false);
        setDraft({});
        router.refresh();
      } else setMsg({ ok: false, text: res.error });
    });

  const cellInput = (c: TableMeta["columns"][number]) =>
    c.options ? (
      <select className={clsx(inputCls, "min-w-[90px] py-1")} value={draft[c.name] ?? ""} onChange={(e) => setDraft({ ...draft, [c.name]: e.target.value })}>
        {!c.required || !(draft[c.name]) ? <option value="">—</option> : null}
        {c.options.filter(Boolean).map((o) => <option key={o} value={o}>{o}</option>)}
      </select>
    ) : (
      <input className={clsx(inputCls, "min-w-[90px] py-1", c.type === "int" && "tabular")} value={draft[c.name] ?? ""}
        placeholder={c.type === "timestamp" ? "YYYY-MM-DDTHH:MM" : c.type === "date" ? "YYYY-MM-DD" : c.required ? "required" : ""}
        onChange={(e) => setDraft({ ...draft, [c.name]: e.target.value })} />
    );

  return (
    <div className={clsx(pending && "opacity-60")}>
      <div className="flex flex-wrap items-center gap-2 px-4 pb-2">
        <button onClick={() => { setAdding(!adding); setDraft({}); setEditing(null); setMsg(null); }} className={clsx(btnCls, "bg-ink text-white")}>
          {adding ? <X size={13} /> : <Plus size={13} />} {adding ? "Cancel" : "Add row"}
        </button>
        <Notice msg={msg} />
      </div>
      {adding ? (
        <div className="mx-4 mb-3 rounded-lg border border-black/10 bg-slate-50 p-3">
          <div className="grid grid-cols-2 gap-2 md:grid-cols-4 xl:grid-cols-6">
            {cols.map((c) => (
              <label key={c.name} className="text-[11px] text-ink-2">{c.name}{c.required ? " *" : ""}<div className="mt-0.5">{cellInput(c)}</div></label>
            ))}
          </div>
          <button onClick={add} className={clsx(btnCls, "mt-2 bg-accent text-white")}>Insert</button>
          <span className="ml-2 text-[11.5px] text-ink-2">Timestamps are IST wall-clock. Readable labels (campaign/owner names) are filled from IDs where possible.</span>
        </div>
      ) : null}
      <div className="overflow-x-auto">
        <table className="w-full border-collapse text-[12px]">
          <thead>
            <tr>
              <th className="sticky left-0 z-10 border-b border-line bg-slate-50 px-2 py-1.5" />
              {cols.map((c) => <th key={c.name} className="whitespace-nowrap border-b border-line bg-slate-50 px-2 py-1.5 text-left text-[11px] font-semibold text-ink-2">{c.name}</th>)}
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => {
              const isEdit = editing === Number(r.row_id);
              const dup = dupKeys.includes(String(r[meta.key]));
              return (
                <Fragment key={String(r.row_id)}>
                  <tr className={clsx("hover:bg-slate-50/70", isEdit && "bg-accent-soft/50")}>
                    <td className="sticky left-0 z-10 whitespace-nowrap border-b border-line/70 bg-surface px-2 py-1">
                      {isEdit ? (
                        <span className="flex gap-1">
                          <button onClick={() => saveEdit(r)} className="rounded bg-accent px-2 py-0.5 text-[11px] font-semibold text-white">Save</button>
                          <button onClick={() => setEditing(null)} className="rounded bg-slate-100 px-2 py-0.5 text-[11px]">Cancel</button>
                        </span>
                      ) : (
                        <span className="flex gap-0.5">
                          <button onClick={() => beginEdit(r)} aria-label="Edit row" className="rounded p-1 text-ink-3 hover:bg-slate-100 hover:text-ink"><Pencil size={13} /></button>
                          <button onClick={() => remove(r)} aria-label="Delete row" className="rounded p-1 text-ink-3 hover:bg-red-50 hover:text-red-700"><Trash2 size={13} /></button>
                          {dup ? <span title="This ID appears more than once (import retry). Metrics count it once; edits apply to every copy." className="self-center rounded bg-amber-100 px-1 text-[10px] text-amber-900">dup</span> : null}
                        </span>
                      )}
                    </td>
                    {cols.map((c) => (
                      <td key={c.name} className="whitespace-nowrap border-b border-line/70 px-2 py-1 tabular">
                        {isEdit ? cellInput(c) : <span className={clsx(c.name === meta.key && "font-medium")}>{show(r[c.name])}</span>}
                      </td>
                    ))}
                  </tr>
                </Fragment>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
