import { clsx } from "clsx";
import type { ReactNode } from "react";
import type { VerdictStatus } from "@/lib/rules";

export function Card({ children, className }: { children: ReactNode; className?: string }) {
  return <section className={clsx("rounded-xl border border-black/10 bg-surface", className)}>{children}</section>;
}

export function CardHeader({ title, subtitle, right }: { title: ReactNode; subtitle?: ReactNode; right?: ReactNode }) {
  return (
    <div className="flex items-start justify-between gap-3 px-4 pt-3.5 pb-2">
      <div className="min-w-0">
        <h2 className="text-[13.5px] font-semibold text-ink">{title}</h2>
        {subtitle ? <p className="mt-0.5 text-xs text-ink-2">{subtitle}</p> : null}
      </div>
      {right ? <div className="shrink-0">{right}</div> : null}
    </div>
  );
}

export function PageHeader({ title, description, right }: { title: string; description?: ReactNode; right?: ReactNode }) {
  return (
    <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
      <div>
        <h1 className="text-xl font-semibold tracking-tight text-ink">{title}</h1>
        {description ? <p className="mt-1 max-w-3xl text-[13px] text-ink-2">{description}</p> : null}
      </div>
      {right}
    </div>
  );
}

/** Origin tag: distinguishes sourced facts from assumptions/plans everywhere in the UI. */
export function Origin({ kind }: { kind: "fact" | "assumption" | "plan" | "derived" }) {
  const map = {
    fact: ["Source data", "bg-emerald-50 text-emerald-800 ring-emerald-200"],
    derived: ["Derived", "bg-sky-50 text-sky-800 ring-sky-200"],
    assumption: ["Assumption", "bg-amber-50 text-amber-800 ring-amber-200"],
    plan: ["Plan (simulated)", "bg-violet-50 text-violet-800 ring-violet-200"],
  } as const;
  const [label, cls] = map[kind];
  return <span className={clsx("inline-flex items-center rounded px-1.5 py-px text-[10.5px] font-medium ring-1 ring-inset", cls)}>{label}</span>;
}

const VERDICT_STYLE: Record<VerdictStatus, { cls: string; icon: string; label: string }> = {
  SCALE: { cls: "bg-emerald-50 text-emerald-800 ring-emerald-300", icon: "▲", label: "Scale" },
  WATCH: { cls: "bg-slate-50 text-slate-700 ring-slate-300", icon: "●", label: "Watch" },
  FIX: { cls: "bg-amber-50 text-amber-900 ring-amber-300", icon: "◆", label: "Fix" },
  STOP: { cls: "bg-red-50 text-red-800 ring-red-300", icon: "■", label: "Stop" },
  LEARNING: { cls: "bg-sky-50 text-sky-800 ring-sky-200", icon: "○", label: "Learning" },
  "N/A": { cls: "bg-gray-50 text-gray-500 ring-gray-200", icon: "–", label: "n/a" },
};

export function VerdictBadge({ status, title }: { status: VerdictStatus; title?: string }) {
  const s = VERDICT_STYLE[status];
  return (
    <span title={title} className={clsx("inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 text-[11px] font-semibold ring-1 ring-inset", s.cls)}>
      <span aria-hidden className="text-[9px]">{s.icon}</span>
      {s.label}
    </span>
  );
}

export function Pill({ children, tone = "slate" }: { children: ReactNode; tone?: "slate" | "blue" | "green" | "amber" | "red" | "violet" }) {
  const tones = {
    slate: "bg-slate-100 text-slate-700",
    blue: "bg-blue-50 text-blue-800",
    green: "bg-emerald-50 text-emerald-800",
    amber: "bg-amber-50 text-amber-900",
    red: "bg-red-50 text-red-800",
    violet: "bg-violet-50 text-violet-800",
  };
  return <span className={clsx("inline-flex items-center whitespace-nowrap rounded px-1.5 py-px text-[11px] font-medium", tones[tone])}>{children}</span>;
}

/** Progress meter against a goal. Fill carries state; track is a lighter step of the same hue. */
export function Meter({ value, marker }: { value: number | null; marker?: number | null }) {
  const v = value === null ? 0 : Math.max(0, Math.min(1.25, value));
  const tone = value === null ? "bg-slate-300" : value >= 1 ? "bg-[var(--good)]" : value >= 0.85 ? "bg-accent" : value >= 0.6 ? "bg-[var(--warning)]" : "bg-[var(--critical)]";
  return (
    <div className="relative h-1.5 w-full rounded-full bg-accent-soft" aria-hidden>
      <div className={clsx("absolute left-0 top-0 h-1.5 rounded-full", tone)} style={{ width: `${(Math.min(v, 1)) * 100}%` }} />
      {marker !== null && marker !== undefined ? (
        <div className="absolute -top-1 h-3.5 w-0.5 rounded bg-ink/70" style={{ left: `calc(${Math.min(1, marker) * 100}% - 1px)` }} title="Expected by now (pace)" />
      ) : null}
    </div>
  );
}

export function Empty({ children }: { children: ReactNode }) {
  return <div className="px-4 py-8 text-center text-sm text-ink-2">{children}</div>;
}

export function Th({ children, className, right }: { children?: ReactNode; className?: string; right?: boolean }) {
  return (
    <th className={clsx("whitespace-nowrap border-b border-line bg-slate-50/70 px-2.5 py-2 text-[11px] font-semibold uppercase tracking-wide text-ink-2", right ? "text-right" : "text-left", className)}>
      {children}
    </th>
  );
}

export function Td({ children, className, right }: { children?: ReactNode; className?: string; right?: boolean }) {
  return <td className={clsx("border-b border-line/70 px-2.5 py-2 align-top text-[12.5px]", right && "text-right tabular", className)}>{children}</td>;
}
