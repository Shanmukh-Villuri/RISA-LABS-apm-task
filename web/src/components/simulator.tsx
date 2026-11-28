"use client";

import { useMemo, useState } from "react";
import { Plus, Trash2 } from "lucide-react";
import { simulateMoves, type Move, type SimCampaign } from "@/lib/simulate";
import { inr, num, signed } from "@/lib/format";
import { useShell } from "./shell/AppShell";
import { inputCls } from "./forms";

export function Simulator({ basis, diminishing, initial }: { basis: SimCampaign[]; diminishing: number; initial: Move[] }) {
  const [moves, setMoves] = useState<Move[]>(initial.length ? initial : [{ from: basis[0]?.campaign_id ?? "", to: basis[1]?.campaign_id ?? "", amount_inr: 10000 }]);
  const [dim, setDim] = useState(diminishing);
  const sim = useMemo(() => simulateMoves(basis, moves, dim), [basis, moves, dim]);
  const { openCopilot, asOf } = useShell();
  const set = (i: number, p: Partial<Move>) => setMoves(moves.map((m, j) => (j === i ? { ...m, ...p } : m)));

  return (
    <div className="space-y-3">
      <div className="overflow-x-auto">
        <table className="w-full border-collapse text-[12.5px]">
          <thead>
            <tr className="text-left text-[11px] uppercase tracking-wide text-ink-2">
              <th className="px-1 py-1.5">Move from</th><th className="px-1">To</th><th className="px-1">Amount (₹)</th>
              <th className="px-1 text-right">Avg ₹/visitor (from)</th><th className="px-1 text-right">Marginal ₹/visitor (to)</th>
              <th className="px-1 text-right">Lost</th><th className="px-1 text-right">Gained</th><th className="px-1 text-right">Net visitors</th><th />
            </tr>
          </thead>
          <tbody>
            {moves.map((m, i) => {
              const l = sim.lines[i] as (typeof sim.lines)[number] & { from_cpv?: number; to_marginal_cpv?: number };
              return (
                <tr key={i} className="border-t border-line">
                  <td className="px-1 py-1.5"><select className={`${inputCls} min-w-[160px]`} value={m.from} onChange={(e) => set(i, { from: e.target.value })}>{basis.map((b) => <option key={b.campaign_id} value={b.campaign_id}>{b.label}</option>)}</select></td>
                  <td className="px-1"><select className={`${inputCls} min-w-[160px]`} value={m.to} onChange={(e) => set(i, { to: e.target.value })}>{basis.map((b) => <option key={b.campaign_id} value={b.campaign_id}>{b.label}</option>)}</select></td>
                  <td className="px-1"><input className={`${inputCls} w-28 tabular`} inputMode="numeric" value={m.amount_inr} onChange={(e) => set(i, { amount_inr: Number(e.target.value.replace(/[^\d]/g, "")) || 0 })} /></td>
                  <td className="px-1 text-right tabular">{l?.from_cpv ? inr(l.from_cpv) : "—"}</td>
                  <td className="px-1 text-right tabular">{l?.to_marginal_cpv ? inr(l.to_marginal_cpv) : "—"}</td>
                  <td className="px-1 text-right tabular text-red-700">{l?.lost_visitors === null || l?.lost_visitors === undefined ? "—" : `−${num(l.lost_visitors)}`}</td>
                  <td className="px-1 text-right tabular text-good-ink">{l?.gained_visitors === null || l?.gained_visitors === undefined ? "—" : `+${num(l.gained_visitors)}`}</td>
                  <td className="px-1 text-right font-semibold tabular">{l?.net_visitors === null || l?.net_visitors === undefined ? "—" : signed(l.net_visitors)}</td>
                  <td className="px-1"><button aria-label="Remove move" onClick={() => setMoves(moves.filter((_, j) => j !== i))} className="rounded p-1 text-ink-3 hover:text-red-700"><Trash2 size={14} /></button></td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      {[...new Set(sim.lines.flatMap((l) => [...l.issues, ...l.warnings]))].map((iss, i) => <div key={i} className="rounded bg-amber-50 px-2 py-1 text-[12px] text-amber-900">{iss}</div>)}
      <div className="flex flex-wrap items-center gap-3">
        <button onClick={() => setMoves([...moves, { from: basis[0]?.campaign_id ?? "", to: basis[1]?.campaign_id ?? "", amount_inr: 10000 }])} className="inline-flex items-center gap-1 rounded-md bg-slate-100 px-2.5 py-1.5 text-[12px] font-medium"><Plus size={13} /> Add move</button>
        <label className="flex items-center gap-2 text-[12px] text-ink-2">Diminishing returns on added spend
          <input type="range" min={0} max={1} step={0.05} value={dim} onChange={(e) => setDim(Number(e.target.value))} />
          <span className="w-10 tabular text-ink">+{Math.round(dim * 100)}%</span>
        </label>
        <div className="flex-1" />
        <div className="text-[13px]">Net effect: <span className={`text-lg font-semibold tabular ${sim.net_visitors >= 0 ? "text-good-ink" : "text-red-700"}`}>{signed(sim.net_visitors)} visitors</span></div>
        <button
          onClick={() => openCopilot(`I'm considering these budget moves as of ${asOf}: ${moves.map((m) => `${inr(m.amount_inr)} from ${m.from} to ${m.to}`).join("; ")}. Simulate them with diminishing returns ${Math.round(dim * 100)}%, tell me the risks and what evidence is weakest, and if it is sound propose the tasks to execute it.`)}
          className="rounded-md border border-accent/30 bg-accent-soft px-2.5 py-1.5 text-[12px] font-medium text-accent">Pressure-test with copilot</button>
      </div>
    </div>
  );
}
