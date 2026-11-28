"use client";

import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { createContext, useContext, useState, useTransition, type ReactNode } from "react";
import { clsx } from "clsx";
import {
  LayoutDashboard, Megaphone, Scale, Target, ListChecks, Database, SlidersHorizontal, Sparkles, CalendarDays,
} from "lucide-react";
import { Copilot } from "@/components/copilot/Copilot";

const NAV = [
  { href: "/", label: "Overview", icon: LayoutDashboard, hint: "Measure" },
  { href: "/campaigns", label: "Campaigns", icon: Megaphone, hint: "Diagnose" },
  { href: "/decide", label: "Decide", icon: Scale, hint: "Allocate" },
  { href: "/plan", label: "Strategy bets", icon: Target, hint: "Prioritise" },
  { href: "/tasks", label: "Tasks", icon: ListChecks, hint: "Execute" },
  { href: "/data", label: "Data", icon: Database, hint: "Edit & audit" },
  { href: "/settings", label: "Assumptions", icon: SlidersHorizontal, hint: "Rules" },
];

const PRESETS = [
  { d: "2025-02-14", label: "Week 4" },
  { d: "2025-03-14", label: "Before revision" },
  { d: "2025-04-11", label: "Event eve" },
  { d: "2025-04-20", label: "Final" },
];

type ShellCtx = { asOf: string; openCopilot: (prompt?: string) => void };
const Ctx = createContext<ShellCtx>({ asOf: "", openCopilot: () => {} });
export const useShell = () => useContext(Ctx);

export function AppShell({ children, defaultAsOf, minDate, maxDate, eventName }: {
  children: ReactNode; defaultAsOf: string; minDate: string; maxDate: string; eventName: string;
}) {
  const pathname = usePathname();
  const sp = useSearchParams();
  const router = useRouter();
  const [pending, start] = useTransition();
  const asOf = sp.get("asOf") ?? defaultAsOf;
  const [copilotOpen, setCopilotOpen] = useState(false);
  const [seedPrompt, setSeedPrompt] = useState<string | undefined>();

  const withAsOf = (href: string) => (sp.get("asOf") ? `${href}?asOf=${sp.get("asOf")}` : href);
  const setAsOf = (d: string) => {
    const next = new URLSearchParams(sp.toString());
    next.set("asOf", d);
    start(() => router.push(`${pathname}?${next.toString()}`));
  };
  const openCopilot = (prompt?: string) => {
    setSeedPrompt(prompt);
    setCopilotOpen(true);
  };

  return (
    <Ctx.Provider value={{ asOf, openCopilot }}>
      <div className="flex min-h-screen">
        <aside className="sticky top-0 hidden h-screen w-56 shrink-0 flex-col border-r border-black/10 bg-surface md:flex">
          <div className="px-4 pb-3 pt-4">
            <div className="text-[11px] font-semibold uppercase tracking-wider text-accent">Growth Center</div>
            <div className="mt-0.5 text-[15px] font-semibold leading-tight">{eventName}</div>
            <div className="mt-0.5 text-[11px] text-ink-2">Attendee acquisition</div>
          </div>
          <nav className="flex-1 space-y-0.5 px-2">
            {NAV.map(({ href, label, icon: Icon, hint }) => {
              const active = href === "/" ? pathname === "/" : pathname.startsWith(href);
              return (
                <Link key={href} href={withAsOf(href)}
                  className={clsx("group flex items-center gap-2.5 rounded-lg px-2.5 py-2 text-[13px]",
                    active ? "bg-accent-soft font-semibold text-accent" : "text-ink-2 hover:bg-slate-50 hover:text-ink")}>
                  <Icon size={16} strokeWidth={2} />
                  <span className="flex-1">{label}</span>
                  <span className="text-[10px] text-ink-3 opacity-0 group-hover:opacity-100">{hint}</span>
                </Link>
              );
            })}
          </nav>
          <div className="m-3 rounded-lg bg-slate-50 p-3 text-[11px] leading-snug text-ink-2">
            Data: CampusFest 2025 source pack (synthetic). Plans, allocations and thresholds are labelled as assumptions.
          </div>
        </aside>

        <div className="flex min-w-0 flex-1 flex-col">
          <header className="sticky top-0 z-20 flex flex-wrap items-center gap-2 border-b border-black/10 bg-surface/90 px-4 py-2 backdrop-blur md:px-6">
            <div className="flex items-center gap-2 text-[12px] text-ink-2">
              <CalendarDays size={15} />
              <span className="font-medium text-ink">As of end of</span>
              <input
                type="date" value={asOf} min={minDate} max={maxDate}
                onChange={(e) => e.target.value && setAsOf(e.target.value)}
                className="rounded-md border border-black/15 bg-white px-2 py-1 text-[12.5px] text-ink tabular"
                aria-label="As-of date"
              />
              <span className="hidden text-ink-3 lg:inline">IST</span>
            </div>
            <div className="flex flex-wrap gap-1">
              {PRESETS.map((p) => (
                <button key={p.d} onClick={() => setAsOf(p.d)}
                  className={clsx("rounded-md px-2 py-1 text-[11.5px]", asOf === p.d ? "bg-ink text-white" : "bg-slate-100 text-ink-2 hover:bg-slate-200")}>
                  {p.label}
                </button>
              ))}
            </div>
            {pending ? <span className="text-[11px] text-ink-3">updating…</span> : null}
            <div className="flex-1" />
            <button onClick={() => openCopilot()}
              className="inline-flex items-center gap-1.5 rounded-lg bg-accent px-3 py-1.5 text-[12.5px] font-semibold text-white shadow-sm hover:brightness-110">
              <Sparkles size={15} /> Ask Growth Copilot
            </button>
          </header>
          <nav className="flex gap-1 overflow-x-auto border-b border-black/10 bg-surface px-3 py-1.5 md:hidden">
            {NAV.map(({ href, label }) => (
              <Link key={href} href={withAsOf(href)} className="whitespace-nowrap rounded px-2 py-1 text-xs text-ink-2">{label}</Link>
            ))}
          </nav>
          <main className={clsx("flex-1 px-4 py-5 md:px-6", pending && "opacity-70 transition-opacity")}>{children}</main>
        </div>

        <Copilot open={copilotOpen} onClose={() => setCopilotOpen(false)} asOf={asOf} page={pathname} seedPrompt={seedPrompt} onSeedConsumed={() => setSeedPrompt(undefined)} />
      </div>
    </Ctx.Provider>
  );
}

/** Small client button any server page can drop in to ask the copilot about something. */
export function AskCopilot({ prompt, label = "Ask copilot", className }: { prompt: string; label?: string; className?: string }) {
  const { openCopilot } = useShell();
  return (
    <button onClick={() => openCopilot(prompt)}
      className={clsx("inline-flex items-center gap-1 rounded-md border border-accent/30 bg-accent-soft px-2 py-1 text-[11.5px] font-medium text-accent hover:bg-accent/15", className)}>
      <Sparkles size={12} /> {label}
    </button>
  );
}
