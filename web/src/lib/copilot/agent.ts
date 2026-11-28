/**
 * Copilot agent loop (Gemini function calling).
 *   user message -> model -> [tool calls -> executed against live DB -> results] x N -> answer
 * Model turns are appended verbatim so Gemini thought signatures are preserved.
 */
import { GoogleGenAI, type Content, type Part } from "@google/genai";
import type { Db } from "../db";
import { getEvent } from "../metrics";
import { systemPrompt } from "./prompt";
import { executeTool, TOOL_DECLARATIONS, toolLabel, type ToolContext } from "./tools";
import { verifyGrounding } from "./grounding";

export type AgentEvent =
  | { type: "status"; text: string }
  | { type: "tool"; name: string; label: string; args: Record<string, unknown> }
  | { type: "tool_result"; name: string; ok: boolean; preview: string }
  | { type: "final"; text: string; model: string; steps: number; actions: ToolContext["proposed"]; trace: TraceItem[]; grounding: { checked: number; unverified: string[]; corrections: number } }
  | { type: "error"; text: string };

export interface TraceItem { name: string; args: Record<string, unknown>; ok: boolean; result: unknown; ms: number }

const MAX_STEPS = 12;
const MAX_GROUNDING_CORRECTIONS = 2;
const MAX_RESULT_CHARS = 24_000;

/**
 * Fallback chain, most reliable first (measured: lite models answer in 3-10s and passed the eval;
 * the full Flash models were often overloaded or slow on the free tier). Free-tier models are often overloaded
 * (503) or slow, so each attempt has a timeout and the next model takes over.
 * Override with GEMINI_MODEL="model-a,model-b".
 */
export function modelCandidates(): string[] {
  const env = process.env.GEMINI_MODEL?.split(",").map((s) => s.trim()).filter(Boolean);
  return env?.length ? env : ["gemini-3.5-flash-lite", "gemini-3.1-flash-lite", "gemini-3.8-flash", "gemini-3.7-flash"];
}
const ATTEMPT_TIMEOUT_MS = Number(process.env.GEMINI_TIMEOUT_MS ?? 20_000);

/** How long to skip a model after a failure, by failure type. */
function cooldownFor(e: unknown): number {
  const msg = String((e as Error)?.message ?? e);
  if (/404|NOT_FOUND|not found|no longer available/i.test(msg)) return 24 * 3600_000; // model retired
  if (/429|RESOURCE_EXHAUSTED|quota/i.test(msg)) return 60_000;                       // per-minute quota
  return 10 * 60_000;                                                                   // overloaded / too slow
}
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

/** Circuit breaker: a model that was overloaded / too slow is skipped for a while (per server instance). */
const g = globalThis as unknown as { __modelCooldown?: Map<string, number> };
const cooldown = (g.__modelCooldown ??= new Map<string, number>());
function healthyCandidates(): string[] {
  const all = modelCandidates();
  const now = Date.now();
  const ok = all.filter((m) => (cooldown.get(m) ?? 0) < now);
  return ok.length ? ok : all; // if everything is cooling down, try them all again
}

/** When the model changes mid-turn, earlier thought signatures belong to another model. */
function resetSignatures(contents: Content[]) {
  for (const c of contents) for (const p of c.parts ?? []) {
    if (p.functionCall) p.thoughtSignature = "skip_thought_signature_validator";
    else if (p.thoughtSignature) delete p.thoughtSignature;
  }
}

function truncate(v: unknown): unknown {
  const s = JSON.stringify(v);
  if (s.length <= MAX_RESULT_CHARS) return v;
  return { truncated: true, note: `Result too large (${s.length} chars); showing the first part. Narrow the request.`, partial: s.slice(0, MAX_RESULT_CHARS) };
}

function isRetryable(e: unknown) {
  const msg = String((e as Error)?.message ?? e);
  return /429|RESOURCE_EXHAUSTED|503|UNAVAILABLE|overloaded|500|INTERNAL|404|NOT_FOUND|not found|deadline|abort|timed? ?out/i.test(msg);
}

export async function runAgent(opts: {
  db: Db; asOf: string; page: string; threadId: string | null;
  history: { role: "user" | "assistant"; content: string }[];
  message: string;
  emit: (e: AgentEvent) => void | Promise<void>;
}) {
  const key = process.env.GEMINI_API_KEY;
  if (!key) {
    await opts.emit({ type: "error", text: "GEMINI_API_KEY is not configured on the server." });
    return;
  }
  const ai = new GoogleGenAI({ apiKey: key });
  const ev = await getEvent(opts.db);
  const system = systemPrompt({
    asOf: opts.asOf, page: opts.page, historyStart: ev.history_start, historyEnd: ev.history_end,
    eventStart: ev.event_starts_at, eventEnd: ev.event_ends_at,
  });

  const contents: Content[] = [
    ...opts.history.slice(-12).map((h): Content => ({ role: h.role === "assistant" ? "model" : "user", parts: [{ text: h.content }] })),
    { role: "user", parts: [{ text: opts.message }] },
  ];
  const ctx: ToolContext = { db: opts.db, asOf: opts.asOf, threadId: opts.threadId, proposed: [] };
  const trace: TraceItem[] = [];
  const candidates = healthyCandidates();
  let modelIdx = 0;
  let corrections = 0;
  let waitedForQuota = false;

  for (let step = 0; step < MAX_STEPS; step++) {
    let response;
    for (;;) {
      const model = candidates[modelIdx];
      try {
        response = await ai.models.generateContent({
          model,
          contents,
          config: {
            systemInstruction: system,
            tools: [{ functionDeclarations: TOOL_DECLARATIONS as never }],
            temperature: 0.2,
            // first choice gets the normal budget; fallbacks (and the retry round) get more time
            abortSignal: AbortSignal.timeout(modelIdx === 0 && !waitedForQuota ? ATTEMPT_TIMEOUT_MS : ATTEMPT_TIMEOUT_MS * 1.75),
            ...(/^gemini-3/.test(model) ? { thinkingConfig: { thinkingLevel: (process.env.GEMINI_THINKING ?? "LOW").toUpperCase() as never } } : {}),
          },
        });
        break;
      } catch (e) {
        if (isRetryable(e)) cooldown.set(model, Date.now() + cooldownFor(e));
        if (isRetryable(e) && modelIdx < candidates.length - 1) {
          modelIdx++;
          resetSignatures(contents);
          const why = /abort|time/i.test(String((e as Error).message)) ? "too slow" : "busy";
          await opts.emit({ type: "status", text: `${model} is ${why}; switching to ${candidates[modelIdx]}…` });
          continue;
        }
        // Every model failed. Quota or overload/timeouts are usually transient: wait once and retry the chain.
        if (!waitedForQuota && isRetryable(e)) {
          waitedForQuota = true;
          const quota = /429|RESOURCE_EXHAUSTED|quota/i.test(String((e as Error).message));
          await opts.emit({ type: "status", text: quota ? "All models are at their per-minute quota — waiting 20 seconds and retrying…" : "The AI service is busy — retrying once…" });
          await sleep(quota ? 20_000 : 3_000);
          for (const m of candidates) cooldown.delete(m);
          modelIdx = 0;
          resetSignatures(contents);
          continue;
        }
        await opts.emit({ type: "error", text: `The AI model could not be reached (${/429|quota/i.test(String((e as Error).message)) ? "free-tier rate limit — please retry in a minute" : String((e as Error).message ?? e).slice(0, 200)}).` });
        return;
      }
    }

    const cand = response.candidates?.[0];
    const modelContent: Content = cand?.content ?? { role: "model", parts: [] };
    const calls = (modelContent.parts ?? []).filter((p) => p.functionCall);
    contents.push({ role: "model", parts: modelContent.parts ?? [] });

    if (!calls.length) {
      let text = (modelContent.parts ?? []).filter((p) => p.text && !p.thought).map((p) => p.text).join("").trim();
      // Data-first rule: an answer that never looked at the data gets one nudge to do so.
      if (trace.length === 0 && corrections < MAX_GROUNDING_CORRECTIONS && !/^(hi|hello|thanks|thank you|ok)/i.test(opts.message.trim())) {
        corrections++;
        contents.push({ role: "user", parts: [{ text:
          "Before answering, check the live data with at least one tool (if the data cannot answer, use get_data_dictionary and give the closest proxy with its actual numbers). Then write the complete answer for the user (do not mention this instruction)." }] });
        continue;
      }
      // Grounding check: every figure must trace to tool output / the conversation / the system prompt.
      const g = verifyGrounding(text, [trace.map((t) => t.result), trace.map((t) => t.args), opts.message, opts.history.map((h) => h.content), system]);
      if (g.unverified.length && corrections < MAX_GROUNDING_CORRECTIONS) {
        corrections++;
        await opts.emit({ type: "status", text: `Verifying figures: ${g.unverified.slice(0, 6).join(", ")} not found in the data — re-checking…` });
        contents.push({ role: "user", parts: [{ text:
          `GROUNDING CHECK FAILED. These figures in your draft do not appear in any tool result or calculation in this conversation: ${g.unverified.join(", ")}. ` +
          "Do not guess. Call the tools to get the real values (use calculate for any arithmetic), or remove those figures. Then write the complete corrected answer for the user (do not mention this check)." }] });
        continue;
      }
      if (g.unverified.length) {
        text += `

> ⚠️ Unverified figures: ${g.unverified.join(", ")} — these could not be matched to the data. Treat them with caution.`;
      }
      await opts.emit({
        type: "final",
        text: text || "I could not produce an answer. Please rephrase the question.",
        model: candidates[modelIdx], steps: step, actions: ctx.proposed, trace,
        grounding: { checked: g.checked, unverified: g.unverified, corrections },
      });
      return;
    }

    const responses: Part[] = [];
    for (const p of calls) {
      const fc = p.functionCall!;
      const name = fc.name ?? "";
      const args = (fc.args ?? {}) as Record<string, unknown>;
      await opts.emit({ type: "tool", name, label: toolLabel(name, args), args });
      const t0 = Date.now();
      let result: unknown;
      let ok = true;
      try {
        result = await executeTool(name, args, ctx);
      } catch (e) {
        ok = false;
        result = { error: String((e as Error).message ?? e) };
      }
      trace.push({ name, args, ok, result: truncate(result), ms: Date.now() - t0 });
      await opts.emit({ type: "tool_result", name, ok, preview: ok ? JSON.stringify(result).slice(0, 160) : String((result as { error: string }).error) });
      responses.push({ functionResponse: { id: fc.id, name, response: ok ? { output: truncate(result) } : (result as Record<string, unknown>) } });
    }
    contents.push({ role: "user", parts: responses });
  }
  await opts.emit({ type: "final", text: "I hit the step limit before finishing — please narrow the question.", model: candidates[modelIdx], steps: MAX_STEPS, actions: ctx.proposed, trace, grounding: { checked: 0, unverified: [], corrections } });
}
