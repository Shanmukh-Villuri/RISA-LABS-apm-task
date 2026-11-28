"use client";

import {
  ResponsiveContainer, LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, BarChart, Bar, Cell, ReferenceLine, Legend,
} from "recharts";
import { campaignColor, fmtShort, inr, num, pct } from "@/lib/format";

const axisTick = { fontSize: 11, fill: "var(--ink-2)" };
const compact = (v: number) => (Math.abs(v) >= 1000 ? `${(v / 1000).toFixed(v % 1000 === 0 ? 0 : 1)}K` : `${v}`);

function TipBox({ title, rows }: { title: string; rows: { color?: string; label: string; value: string }[] }) {
  return (
    <div className="rounded-lg border border-black/10 bg-white px-3 py-2 text-[12px] shadow-lg">
      <div className="mb-1 font-semibold text-ink">{title}</div>
      {rows.map((r) => (
        <div key={r.label} className="flex items-center gap-2">
          {r.color ? <span className="inline-block h-2 w-2 rounded-full" style={{ background: r.color }} /> : null}
          <span className="text-ink-2">{r.label}</span>
          <span className="ml-auto pl-3 font-medium tabular text-ink">{r.value}</span>
        </div>
      ))}
    </div>
  );
}

function LegendRow({ items }: { items: { color: string; label: string; dashed?: boolean }[] }) {
  return (
    <div className="flex flex-wrap gap-x-4 gap-y-1 px-1 pb-1 text-[11.5px] text-ink-2">
      {items.map((i) => (
        <span key={i.label} className="inline-flex items-center gap-1.5">
          <span className="inline-block h-[2px] w-4 rounded" style={{ background: i.color, opacity: i.dashed ? 0.6 : 1 }} />
          {i.label}
        </span>
      ))}
    </div>
  );
}

// ---------------------------------------------------------------- cumulative progress
export interface CumPoint { d: string; registrants: number; visitors: number; expected: number | null; goal: number | null }

export function CumulativeChart({ data, showVisitors }: { data: CumPoint[]; showVisitors: boolean }) {
  const items = [
    { color: "var(--series-1)", label: "Registrants (actual)" },
    { color: "#9aa0a6", label: "Expected by plan pace" },
    { color: "var(--ink)", label: "Registration goal (version in force)" },
    ...(showVisitors ? [{ color: "var(--series-3)", label: "Verified visitors" }] : []),
  ];
  return (
    <div>
      <LegendRow items={items} />
      <div className="h-[250px]">
        <ResponsiveContainer>
          <LineChart data={data} margin={{ top: 8, right: 16, left: 0, bottom: 0 }}>
            <CartesianGrid vertical={false} />
            <XAxis dataKey="d" tickFormatter={fmtShort} tick={axisTick} minTickGap={36} />
            <YAxis tick={axisTick} tickFormatter={compact} width={42} />
            <Tooltip content={({ active, payload, label }) => active && payload?.length ? (
              <TipBox title={fmtShort(String(label))} rows={payload.map((p) => ({ color: String(p.color), label: String(p.name), value: num(Number(p.value)) }))} />
            ) : null} />
            <Line type="stepAfter" dataKey="goal" name="Goal" stroke="var(--ink)" strokeWidth={1.25} dot={false} isAnimationActive={false} />
            <Line type="monotone" dataKey="expected" name="Expected by pace" stroke="#9aa0a6" strokeWidth={2} dot={false} isAnimationActive={false} />
            <Line type="monotone" dataKey="registrants" name="Registrants" stroke="var(--series-1)" strokeWidth={2} dot={false} isAnimationActive={false} />
            {showVisitors ? <Line type="monotone" dataKey="visitors" name="Visitors" stroke="var(--series-3)" strokeWidth={2} dot={false} isAnimationActive={false} /> : null}
          </LineChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------- funnel
export interface FunnelStage { stage: string; value: number; note?: string; rate?: string | null }

export function FunnelChart({ stages }: { stages: FunnelStage[] }) {
  const max = Math.max(1, ...stages.map((s) => s.value));
  const ramp = ["#84b9f3", "#519ced", "#257de0", "#1b64be", "#0f4a96"];
  return (
    <div className="space-y-2 px-4 pb-4">
      {stages.map((s, i) => (
        <div key={s.stage}>
          <div className="mb-0.5 flex items-baseline justify-between gap-2 text-[12px]">
            <span className="font-medium text-ink">{s.stage}</span>
            <span className="tabular text-ink">
              {num(s.value)}
              {s.rate ? <span className="ml-2 text-[11px] text-ink-2">{s.rate}</span> : null}
            </span>
          </div>
          <div className="h-[14px] w-full rounded-r bg-slate-50">
            <div className="h-[14px] rounded-r" style={{ width: `${Math.max(0.5, (s.value / max) * 100)}%`, background: ramp[Math.min(i, ramp.length - 1)] }} title={`${s.stage}: ${num(s.value)}`} />
          </div>
          {s.note ? <div className="mt-0.5 text-[11px] text-ink-3">{s.note}</div> : null}
        </div>
      ))}
    </div>
  );
}

// ---------------------------------------------------------------- weekly stacked spend
export function WeeklyStackChart({ data, campaigns, valueKind = "inr" }: {
  data: Record<string, number | string>[]; campaigns: { id: string; label: string }[]; valueKind?: "inr" | "count";
}) {
  const fmt = valueKind === "inr" ? (v: number) => inr(v) : (v: number) => num(v);
  return (
    <div>
      <div className="flex flex-wrap gap-x-3 gap-y-1 px-1 pb-1 text-[11.5px] text-ink-2">
        {campaigns.map((c) => (
          <span key={c.id} className="inline-flex items-center gap-1.5">
            <span className="inline-block h-2.5 w-2.5 rounded-sm" style={{ background: campaignColor(c.id) }} />
            {c.label}
          </span>
        ))}
      </div>
      <div className="h-[230px]">
        <ResponsiveContainer>
          <BarChart data={data} margin={{ top: 8, right: 8, left: 0, bottom: 0 }} barCategoryGap="22%">
            <CartesianGrid vertical={false} />
            <XAxis dataKey="week" tickFormatter={fmtShort} tick={axisTick} minTickGap={20} />
            <YAxis tick={axisTick} tickFormatter={compact} width={42} />
            <Tooltip cursor={{ fill: "rgba(0,0,0,0.04)" }} content={({ active, payload, label }) => active && payload?.length ? (
              <TipBox title={`Week of ${fmtShort(String(label))}`} rows={[...payload].reverse().filter((p) => Number(p.value) !== 0).map((p) => ({ color: String(p.color), label: String(p.name), value: fmt(Number(p.value)) }))} />
            ) : null} />
            {campaigns.map((c, i) => (
              <Bar key={c.id} dataKey={c.id} name={c.label} stackId="s" fill={campaignColor(c.id)} maxBarSize={24}
                stroke="var(--surface)" strokeWidth={1}
                radius={i === campaigns.length - 1 ? [4, 4, 0, 0] : [0, 0, 0, 0]} isAnimationActive={false} />
            ))}
          </BarChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------- campaign comparison bars
export function CampaignBars({ data, format, reference, referenceLabel }: {
  data: { id: string; label: string; value: number | null }[];
  format: "inr" | "pct" | "num"; reference?: number | null; referenceLabel?: string;
}) {
  const f = format === "inr" ? (v: number) => inr(v) : format === "pct" ? (v: number) => pct(v, 0) : (v: number) => num(v);
  const rows = data.filter((d) => d.value !== null) as { id: string; label: string; value: number }[];
  return (
    <div style={{ height: Math.max(140, rows.length * 30 + 30) }}>
      <ResponsiveContainer>
        <BarChart data={rows} layout="vertical" margin={{ top: 4, right: 56, left: 4, bottom: 4 }}>
          <CartesianGrid horizontal={false} />
          <XAxis type="number" tick={axisTick} tickFormatter={(v) => (format === "pct" ? `${Math.round(v * 100)}%` : compact(v))} />
          <YAxis type="category" dataKey="label" tick={{ ...axisTick, fill: "var(--ink)" }} width={128} />
          <Tooltip cursor={{ fill: "rgba(0,0,0,0.04)" }} content={({ active, payload }) => active && payload?.length ? (
            <TipBox title={String(payload[0].payload.label)} rows={[{ label: "Value", value: f(Number(payload[0].value)) }]} />
          ) : null} />
          {reference !== null && reference !== undefined ? (
            <ReferenceLine x={reference} stroke="var(--ink)" strokeWidth={1} label={{ value: referenceLabel ?? "", position: "top", fontSize: 10, fill: "var(--ink-2)" }} />
          ) : null}
          <Bar dataKey="value" maxBarSize={18} radius={[0, 4, 4, 0]} isAnimationActive={false}
            label={{ position: "right", fontSize: 11, fill: "var(--ink)", formatter: (v: unknown) => f(Number(v)) }}>
            {rows.map((r) => <Cell key={r.id} fill={campaignColor(r.id)} />)}
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

// ---------------------------------------------------------------- share comparison (grouped)
export function ShareChart({ data, showVisitors }: { data: { label: string; spend: number; registrants: number; visitors: number | null }[]; showVisitors: boolean }) {
  const series = [
    { key: "spend", label: "Share of spend", color: "var(--series-1)" },
    { key: "registrants", label: "Share of registrants", color: "var(--series-2)" },
    ...(showVisitors ? [{ key: "visitors", label: "Share of visitors", color: "var(--series-3)" }] : []),
  ];
  return (
    <div>
      <LegendRow items={series.map((s) => ({ color: s.color, label: s.label }))} />
      <div className="h-[240px]">
        <ResponsiveContainer>
          <BarChart data={data} margin={{ top: 8, right: 8, left: 0, bottom: 0 }} barGap={2} barCategoryGap="24%">
            <CartesianGrid vertical={false} />
            <XAxis dataKey="label" tick={axisTick} interval={0} tickFormatter={(v: string) => (v.length > 12 ? `${v.slice(0, 11)}…` : v)} />
            <YAxis tick={axisTick} tickFormatter={(v) => `${Math.round(v * 100)}%`} width={38} />
            <Tooltip cursor={{ fill: "rgba(0,0,0,0.04)" }} content={({ active, payload, label }) => active && payload?.length ? (
              <TipBox title={String(label)} rows={payload.map((p) => ({ color: String(p.color), label: String(p.name), value: pct(Number(p.value)) }))} />
            ) : null} />
            {series.map((s) => (
              <Bar key={s.key} dataKey={s.key} name={s.label} fill={s.color} maxBarSize={16} radius={[4, 4, 0, 0]} isAnimationActive={false} />
            ))}
          </BarChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------- simple daily line for a campaign
export function DailyLines({ data, lines }: { data: Record<string, number | string>[]; lines: { key: string; label: string; color: string }[] }) {
  return (
    <div>
      {lines.length > 1 ? <LegendRow items={lines.map((l) => ({ color: l.color, label: l.label }))} /> : null}
      <div className="h-[220px]">
        <ResponsiveContainer>
          <LineChart data={data} margin={{ top: 8, right: 16, left: 0, bottom: 0 }}>
            <CartesianGrid vertical={false} />
            <XAxis dataKey="d" tickFormatter={fmtShort} tick={axisTick} minTickGap={36} />
            <YAxis tick={axisTick} tickFormatter={compact} width={42} />
            <Tooltip content={({ active, payload, label }) => active && payload?.length ? (
              <TipBox title={fmtShort(String(label))} rows={payload.map((p) => ({ color: String(p.color), label: String(p.name), value: num(Number(p.value)) }))} />
            ) : null} />
            {lines.map((l) => <Line key={l.key} type="monotone" dataKey={l.key} name={l.label} stroke={l.color} strokeWidth={2} dot={false} isAnimationActive={false} />)}
          </LineChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}

export { Legend };
