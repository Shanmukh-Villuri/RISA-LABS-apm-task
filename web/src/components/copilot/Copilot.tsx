"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import { clsx } from "clsx";
import { Check, ChevronDown, ChevronRight, History, Loader2, Plus, Send, Sparkles, X, Wrench, AlertTriangle } from "lucide-react";

type Action = { id: string; kind: string; summary: string; payload: Record<string, unknown>; status?: string };
type TraceItem = { name: string; args: Record<string, unknown>; ok: boolean; ms: number; result: unknown };
type Msg = {
  id?: number; role: "user" | "assistant"; content: string;
  meta?: { model?: string; steps?: number; actions?: Action[]; trace?: TraceItem[]; as_of?: string; error?: boolean; system_note?: boolean; grounding?: { checked: number; unverified: string[]; corrections: number } } | null;
};

const STORAGE_KEY = "growth-copilot-thread";

const SUGGESTIONS = (asOf: string) => [
  `Where are we against the targets as of ${asOf}, and what is the single biggest risk?`,
  "Which campaigns should we scale, fix or stop — and why?",
  "What changed in the last 7 days, and what drove it?",
  "Simulate moving ₹20,000 from Paid Social to College Partnerships.",
  "Which college sent us the most visitors?",
  "Create a task for Arjun to pause Paid Social broad audiences by Friday.",
];

export function Copilot({ open, onClose, asOf, page, seedPrompt, onSeedConsumed }: {
  open: boolean; onClose: () => void; asOf: string; page: string; seedPrompt?: string; onSeedConsumed: () => void;
}) {
  const router = useRouter();
  const [threadId, setThreadId] = useState<string | null>(null);
  const [messages, setMessages] = useState<Msg[]>([]);
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState(false);
  const [progress, setProgress] = useState<{ kind: "tool" | "status"; text: string; ok?: boolean }[]>([]);
  const [threads, setThreads] = useState<{ id: string; title: string; created_at: string; messages: number }[] | null>(null);
  const scroller = useRef<HTMLDivElement>(null);

  const loadThread = useCallback(async (id: string) => {
    const r = await fetch(`/api/copilot/threads/${id}`);
    if (!r.ok) return;
    const j = await r.json();
    setThreadId(id);
    setMessages(j.messages);
    localStorage.setItem(STORAGE_KEY, id);
  }, []);

  useEffect(() => {
    if (!open) return;
    const saved = localStorage.getItem(STORAGE_KEY);
    if (saved && !threadId) loadThread(saved);
  }, [open, threadId, loadThread]);

  useEffect(() => {
    scroller.current?.scrollTo({ top: scroller.current.scrollHeight, behavior: "smooth" });
  }, [messages, progress]);

  const send = useCallback(async (text: string) => {
    const message = text.trim();
    if (!message || busy) return;
    setInput("");
    setBusy(true);
    setProgress([]);
    setMessages((m) => [...m, { role: "user", content: message }]);
    try {
      const res = await fetch("/api/copilot", {
        method: "POST", headers: { "content-type": "application/json" },
        body: JSON.stringify({ threadId, message, asOf, page }),
      });
      if (!res.ok || !res.body) {
        const j = await res.json().catch(() => ({ error: res.statusText }));
        throw new Error(j.error ?? "Request failed");
      }
      const reader = res.body.getReader();
      const dec = new TextDecoder();
      let buf = "";
      for (;;) {
        const { done, value } = await reader.read();
        if (done) break;
        buf += dec.decode(value, { stream: true });
        let nl: number;
        while ((nl = buf.indexOf("\n")) >= 0) {
          const line = buf.slice(0, nl).trim();
          buf = buf.slice(nl + 1);
          if (!line) continue;
          const e = JSON.parse(line);
          if (e.type === "thread") {
            setThreadId(e.threadId);
            localStorage.setItem(STORAGE_KEY, e.threadId);
          } else if (e.type === "tool") setProgress((p) => [...p, { kind: "tool", text: e.label }]);
          else if (e.type === "tool_result") setProgress((p) => p.map((x, i) => (i === p.length - 1 ? { ...x, ok: e.ok } : x)));
          else if (e.type === "status") setProgress((p) => [...p, { kind: "status", text: e.text }]);
          else if (e.type === "final") {
            setMessages((m) => [...m, { id: e.messageId, role: "assistant", content: e.text, meta: { model: e.model, steps: e.steps, actions: e.actions, trace: e.trace, grounding: e.grounding } }]);
          } else if (e.type === "error") {
            setMessages((m) => [...m, { role: "assistant", content: `⚠️ ${e.text}`, meta: { error: true } }]);
          }
        }
      }
    } catch (err) {
      setMessages((m) => [...m, { role: "assistant", content: `⚠️ ${(err as Error).message}`, meta: { error: true } }]);
    } finally {
      setBusy(false);
      setProgress([]);
    }
  }, [busy, threadId, asOf, page]);

  useEffect(() => {
    if (open && seedPrompt && !busy) {
      onSeedConsumed();
      send(seedPrompt);
    }
  }, [open, seedPrompt, busy, send, onSeedConsumed]);

  const resolve = async (actionId: string, decision: "confirm" | "reject") => {
    const r = await fetch(`/api/copilot/actions/${actionId}`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ decision }) });
    const j = await r.json();
    if (!j.ok) {
      alert(j.error ?? "Could not apply the action.");
      return;
    }
    if (threadId) await loadThread(threadId);
    router.refresh();
  };

  const newChat = () => {
    setThreadId(null);
    setMessages([]);
    localStorage.removeItem(STORAGE_KEY);
  };

  const showThreads = async () => {
    if (threads) { setThreads(null); return; }
    const r = await fetch("/api/copilot");
    setThreads((await r.json()).threads);
  };

  if (!open) return null;
  return (
    <aside className="fixed inset-y-0 right-0 z-40 flex w-full max-w-[520px] flex-col border-l border-black/10 bg-surface shadow-2xl" aria-label="Growth Copilot">
      <div className="flex items-center gap-2 border-b border-black/10 px-4 py-2.5">
        <Sparkles size={16} className="text-accent" />
        <div className="flex-1">
          <div className="text-[13.5px] font-semibold">Growth Copilot</div>
          <div className="text-[11px] text-ink-2">Answers from live app data · as of {asOf} · actions need your confirmation</div>
        </div>
        <button onClick={showThreads} className="rounded p-1.5 text-ink-2 hover:bg-slate-100" title="Past conversations"><History size={16} /></button>
        <button onClick={newChat} className="rounded p-1.5 text-ink-2 hover:bg-slate-100" title="New conversation"><Plus size={16} /></button>
        <button onClick={onClose} className="rounded p-1.5 text-ink-2 hover:bg-slate-100" title="Close"><X size={16} /></button>
      </div>

      {threads ? (
        <div className="max-h-64 overflow-y-auto border-b border-black/10 bg-slate-50 px-2 py-2">
          {threads.length === 0 ? <div className="px-2 py-1 text-[12px] text-ink-2">No conversations yet.</div> : null}
          {threads.map((t) => (
            <button key={t.id} onClick={() => { loadThread(t.id); setThreads(null); }}
              className={clsx("block w-full truncate rounded px-2 py-1.5 text-left text-[12px] hover:bg-white", t.id === threadId && "bg-white font-medium")}>
              {t.title} <span className="text-ink-3">· {t.messages} msgs</span>
            </button>
          ))}
        </div>
      ) : null}

      <div ref={scroller} className="flex-1 space-y-3 overflow-y-auto px-4 py-3">
        {messages.length === 0 ? (
          <div className="space-y-3">
            <p className="text-[12.5px] text-ink-2">
              I analyse the campaign data in this app (not general marketing knowledge), show my evidence, tell you when the data can&apos;t answer, and turn decisions into tasks once you confirm. Try:
            </p>
            <div className="grid gap-1.5">
              {SUGGESTIONS(asOf).map((s) => (
                <button key={s} onClick={() => send(s)} className="rounded-lg border border-black/10 px-3 py-2 text-left text-[12.5px] hover:border-accent/40 hover:bg-accent-soft">{s}</button>
              ))}
            </div>
          </div>
        ) : null}

        {messages.map((m, i) => <Message key={m.id ?? `m${i}`} m={m} onResolve={resolve} />)}

        {busy ? (
          <div className="rounded-lg border border-dashed border-accent/40 bg-accent-soft/40 px-3 py-2 text-[12px]">
            <div className="flex items-center gap-1.5 font-medium text-accent"><Loader2 size={13} className="animate-spin" /> Analysing…</div>
            <ul className="mt-1 space-y-0.5 text-ink-2">
              {progress.map((p, i) => (
                <li key={i} className="flex items-center gap-1.5">
                  {p.kind === "status" ? <AlertTriangle size={11} className="text-amber-600" /> : p.ok === false ? <X size={11} className="text-red-600" /> : p.ok ? <Check size={11} className="text-emerald-600" /> : <Loader2 size={11} className="animate-spin" />}
                  {p.text}
                </li>
              ))}
            </ul>
          </div>
        ) : null}
      </div>

      <form className="border-t border-black/10 p-3" onSubmit={(e) => { e.preventDefault(); send(input); }}>
        <div className="flex items-end gap-2">
          <textarea
            value={input} onChange={(e) => setInput(e.target.value)} rows={2} maxLength={2000}
            onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); send(input); } }}
            placeholder="Ask about performance, diagnose a campaign, or ask me to create a task…"
            className="flex-1 resize-none rounded-lg border border-black/15 px-3 py-2 text-[13px] outline-none focus:border-accent focus:ring-2 focus:ring-accent/20"
          />
          <button disabled={busy || !input.trim()} className="rounded-lg bg-accent p-2.5 text-white disabled:opacity-40" aria-label="Send"><Send size={16} /></button>
        </div>
      </form>
    </aside>
  );
}

function Message({ m, onResolve }: { m: Msg; onResolve: (id: string, d: "confirm" | "reject") => void }) {
  const [showTrace, setShowTrace] = useState(false);
  if (m.role === "user") {
    return <div className="ml-10 rounded-xl rounded-tr-sm bg-ink px-3 py-2 text-[13px] text-white">{m.content}</div>;
  }
  if (m.meta?.system_note) {
    return <div className="rounded-md bg-emerald-50 px-3 py-1.5 text-[12px] text-emerald-900">{m.content}</div>;
  }
  const actions = m.meta?.actions ?? [];
  const trace = m.meta?.trace ?? [];
  return (
    <div className={clsx("mr-4 rounded-xl rounded-tl-sm border px-3 py-2", m.meta?.error ? "border-red-200 bg-red-50" : "border-black/10 bg-white")}>
      <div className="prose-chat text-[13px] leading-relaxed">
        <ReactMarkdown remarkPlugins={[remarkGfm]}>{m.content}</ReactMarkdown>
      </div>

      {actions.map((a) => (
        <div key={a.id} className="mt-2 rounded-lg border border-violet-200 bg-violet-50/60 p-2.5">
          <div className="text-[11px] font-semibold uppercase tracking-wide text-violet-800">Proposed action · {a.kind.replace("_", " ")}</div>
          <div className="mt-0.5 text-[12.5px] font-medium">{a.summary}</div>
          <pre className="mt-1 max-h-28 overflow-auto whitespace-pre-wrap rounded bg-white/70 p-1.5 text-[11px] text-ink-2">{JSON.stringify(a.payload, null, 1)}</pre>
          {(a.status ?? "pending") === "pending" ? (
            <div className="mt-1.5 flex gap-2">
              <button onClick={() => onResolve(a.id, "confirm")} className="rounded-md bg-violet-700 px-2.5 py-1 text-[12px] font-semibold text-white">Confirm</button>
              <button onClick={() => onResolve(a.id, "reject")} className="rounded-md bg-white px-2.5 py-1 text-[12px] font-medium text-ink-2 ring-1 ring-black/10">Reject</button>
            </div>
          ) : (
            <div className={clsx("mt-1.5 text-[12px] font-semibold", a.status === "confirmed" ? "text-emerald-700" : "text-ink-3")}>{a.status === "confirmed" ? "✓ Confirmed and saved" : "✗ Rejected"}</div>
          )}
        </div>
      ))}

      {m.meta?.grounding && m.meta.grounding.checked > 0 ? (
        <div className={clsx("mt-2 text-[11px]", m.meta.grounding.unverified.length ? "text-amber-800" : "text-emerald-700")}>
          {m.meta.grounding.unverified.length
            ? `⚠ ${m.meta.grounding.unverified.length} of ${m.meta.grounding.checked} figures could not be verified against the data`
            : `✓ All ${m.meta.grounding.checked} figures verified against tool results${m.meta.grounding.corrections ? ` (after ${m.meta.grounding.corrections} self-correction${m.meta.grounding.corrections > 1 ? "s" : ""})` : ""}`}
        </div>
      ) : null}
      {trace.length ? (
        <div className="mt-2 border-t border-line pt-1.5">
          <button onClick={() => setShowTrace(!showTrace)} className="flex items-center gap-1 text-[11px] font-medium text-ink-2 hover:text-ink">
            {showTrace ? <ChevronDown size={12} /> : <ChevronRight size={12} />}<Wrench size={11} /> Evidence: {trace.length} data look-up{trace.length === 1 ? "" : "s"}{m.meta?.model ? ` · ${m.meta.model}` : ""}
          </button>
          {showTrace ? (
            <ol className="mt-1 space-y-1">
              {trace.map((t, i) => (
                <li key={i} className="rounded bg-slate-50 p-1.5 text-[11px]">
                  <div className="font-mono font-semibold">{t.ok ? "✓" : "✗"} {t.name}({JSON.stringify(t.args)}) <span className="font-normal text-ink-3">{t.ms}ms</span></div>
                  <pre className="mt-0.5 max-h-40 overflow-auto whitespace-pre-wrap text-ink-2">{JSON.stringify(t.result, null, 1).slice(0, 4000)}</pre>
                </li>
              ))}
            </ol>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}
