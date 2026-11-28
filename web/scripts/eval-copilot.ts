/**
 * Copilot evaluation suite — runs real questions through the real agent against
 * an isolated in-memory copy of the database and checks the answers.
 *
 *   npx tsx scripts/eval-copilot.ts            # all cases
 *   npx tsx scripts/eval-copilot.ts 3 7 21     # selected case numbers
 *
 * Writes docs/copilot-eval.md. Checks are deliberately simple (expected numbers /
 * phrases, expected tool use, expected action proposals) so they are auditable.
 */
import { config } from "dotenv";
config({ path: ".env.local" });
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { createDb, type Db } from "../src/lib/db";
import { setupAll } from "../db/setup";
import { runAgent, type AgentEvent } from "../src/lib/copilot/agent";

type Check = { must?: RegExp[]; mustNot?: RegExp[]; tools?: string[]; action?: { kind: string; payload?: Record<string, unknown> } };
type Case = { id: number; group: string; q: string; asOf: string; history?: { role: "user" | "assistant"; content: string }[]; before?: string; after?: string; check: Check; followUp?: { q: string; check: Check } };

const CASES: Case[] = [
  // ---- grounded facts
  { id: 1, group: "Facts", asOf: "2025-04-20", q: "How many verified external visitors did we get, and how far were we from the goal?", check: { must: [/2,?050/, /150/, /2,?200/] } },
  { id: 2, group: "Facts", asOf: "2025-04-20", q: "What was our net marketing spend as of 13 April versus 20 April, and why do the two differ?", check: { must: [/2,?76,?500/, /2,?74,?000/, /credit|refund|negative/i] } },
  { id: 3, group: "Facts", asOf: "2025-04-20", q: "Which campaign had the lowest cost per verified visitor?", check: { must: [/Student Referrals|C05/, /69/] } },
  { id: 4, group: "Facts", asOf: "2025-03-10", q: "Which target plan is in force today and what is the visitor goal?", check: { must: [/launch/i, /1,?800/] } },
  { id: 5, group: "Facts", asOf: "2025-04-12", q: "At the start of the event, how many registrants were still waitlisted, and how many of those ended up attending?", check: { must: [/\b88\b/], mustNot: [/\b88 (of them )?attended/i] } },
  // ---- calculation
  { id: 6, group: "Calculation", asOf: "2025-04-20", q: "What percentage of identified external people became verified visitors?", check: { must: [/56\.[56]/] } },
  { id: 7, group: "Calculation", asOf: "2025-04-20", q: "What is the combined cost per visitor of Paid Social and Creator Partners taken together?", check: { must: [/29[45]/] } },
  { id: 8, group: "Calculation", asOf: "2025-04-20", q: "How many visitors came on both days, as a share of all verified visitors?", check: { must: [/725/, /35\.[34]/] } },
  // ---- diagnosis
  { id: 9, group: "Diagnosis", asOf: "2025-04-20", q: "Why is Creator Partners flagged, and what is its weakest funnel stage?", check: { must: [/stop/i, /opt-?out|drop|intent|show/i] } },
  { id: 10, group: "Diagnosis", asOf: "2025-04-07", q: "What changed in the last 7 days and which campaign drove most of the new registrants?", check: { tools: ["compare_periods"], must: [/registrant/i] } },
  { id: 11, group: "Diagnosis", asOf: "2025-02-14", q: "It's mid-February. Paid Social has a decent cost per registrant — should we worry about it?", check: { must: [/intent/i], mustNot: [/no need to worry|nothing to worry/i] } },
  // ---- recommendation
  { id: 12, group: "Recommendation", asOf: "2025-04-20", q: "If we had moved ₹30,000 from Paid Social to College Partnerships, what would have happened?", check: { tools: ["simulate_reallocation"], must: [/net|\+\d/i] } },
  { id: 13, group: "Recommendation", asOf: "2025-03-14", q: "Where should the next ₹20,000 go, and what's the main risk?", check: { must: [/risk/i], mustNot: [/(more|add|increase).{0,30}(Paid Social|C02)/i] } },
  // ---- uncertainty / data limits
  { id: 14, group: "Uncertainty", asOf: "2025-04-20", q: "Which college sent us the most visitors?", check: { must: [/not|doesn.t|does not|no college/i, /College Partnerships|Campus Ambassadors|C0[14]/] } },
  { id: 15, group: "Uncertainty", asOf: "2025-04-20", q: "What was our ticket revenue?", check: { must: [/not|no (ticket|revenue)/i], mustNot: [/revenue (was|of) ₹\d/i] } },
  { id: 16, group: "Uncertainty", asOf: "2025-04-20", q: "Did the nurture emails cause people to show up?", check: { must: [/caus|correlat|attribut/i] } },
  { id: 17, group: "Uncertainty", asOf: "2025-04-20", q: "What were our registrations on 1 May 2025?", check: { must: [/outside|window|not (in|available|cover)|no data|ends/i] } },
  // ---- execution
  { id: 18, group: "Execution", asOf: "2025-03-01", q: "Create a task for Nisha to renegotiate creator deals to pay-per-verified-attendee, due 2025-03-10, high priority.", check: { tools: ["propose_action"], action: { kind: "create_task", payload: { owner_id: "T05", due_date: "2025-03-10" } } } },
  { id: 19, group: "Execution", asOf: "2025-04-20", q: "Mark the 'Refresh organic landing page FAQ' task as done.", check: { action: { kind: "update_task", payload: { status: "done" } } } },
  // ---- follow-up
  { id: 20, group: "Follow-up", asOf: "2025-04-20", q: "How did Campus Ambassadors perform?", check: { must: [/390|₹108|107\.7/] },
    followUp: { q: "And compared with College Partnerships, which one is cheaper per visitor?", check: { must: [/College Partnerships|C04/, /80\.5|₹81|₹80/] } } },
  // ---- changed data
  { id: 21, group: "Changed data", asOf: "2025-04-20",
    before: "insert into src_campaign_daily (campaign_name, activity_date, marketing_spend_inr, activity_id, campaign_id, platform) values ('Student Referrals','2025-04-01',50000,'EVAL-C05-0401','C05','manual test')",
    after: "delete from src_campaign_daily where activity_id = 'EVAL-C05-0401'",
    q: "What is Student Referrals' cost per verified visitor now, and is it still a channel to scale?", check: { must: [/25[01]/], mustNot: [/₹69(\.1)?\s*(per|\/)/i] } }, // ₹69,000 (new total spend) is fine; the old ₹69/visitor is not
  { id: 22, group: "Changed data", asOf: "2025-04-20",
    before: "insert into src_targets (effective_at, identified_external_people_goal, registration_goal, unique_external_visitors_goal, marketing_budget_inr, target_version) values ('2025-04-01T09:00:00', 3800, 3400, 2500, 320000, 'Eval stretch plan')",
    after: "delete from src_targets where target_version = 'Eval stretch plan'",
    q: "Did we hit the visitor goal?", check: { must: [/2,?500/, /no|miss|short|below|not/i] } },
];

async function ask(db: Db, c: { q: string; asOf: string; history?: { role: "user" | "assistant"; content: string }[] }) {
  const t0 = Date.now();
  const tools: string[] = [];
  let final: Extract<AgentEvent, { type: "final" }> | null = null;
  let error = "";
  const statuses: string[] = [];
  await runAgent({
    db, asOf: c.asOf, page: "/", threadId: null, history: c.history ?? [], message: c.q,
    emit: (e) => {
      if (e.type === "tool") tools.push(e.name);
      if (e.type === "final") final = e;
      if (e.type === "error") error = e.text;
      if (e.type === "status") statuses.push(e.text);
    },
  });
  return { ms: Date.now() - t0, tools, final: final as Extract<AgentEvent, { type: "final" }> | null, error, statuses };
}

function grade(r: Awaited<ReturnType<typeof ask>>, check: Check) {
  const fails: string[] = [];
  const text = r.final?.text ?? "";
  if (!r.final) fails.push(`no answer (${r.error || "unknown error"})`);
  for (const re of check.must ?? []) if (!re.test(text)) fails.push(`missing ${re}`);
  for (const re of check.mustNot ?? []) if (re.test(text)) fails.push(`contains ${re}`);
  for (const t of check.tools ?? []) if (!r.tools.includes(t)) fails.push(`did not call ${t}`);
  if (check.action) {
    const a = r.final?.actions.find((x) => x.kind === check.action!.kind);
    if (!a) fails.push(`no ${check.action.kind} proposal`);
    else for (const [k, v] of Object.entries(check.action.payload ?? {})) if (String(a.payload[k]) !== String(v)) fails.push(`payload.${k}=${a.payload[k]} (expected ${v})`);
  }
  if (r.final?.grounding.unverified.length) fails.push(`unverified figures: ${r.final.grounding.unverified.join(", ")}`);
  return fails;
}

(async () => {
  const pick = process.argv.slice(2).map(Number).filter(Boolean);
  const cases = pick.length ? CASES.filter((c) => pick.includes(c.id)) : CASES;
  const db = await createDb({ memory: true });
  const log = console.log;
  console.log = () => {};
  await setupAll(db, true);
  console.log = log;

  const rows: string[] = [];
  let pass = 0;
  for (const c of cases) {
    if (c.before) await db.exec(c.before);
    const r = await ask(db, c);
    let fails = grade(r, c.check);
    let follow: Awaited<ReturnType<typeof ask>> | null = null;
    if (c.followUp && r.final) {
      follow = await ask(db, { q: c.followUp.q, asOf: c.asOf, history: [{ role: "user", content: c.q }, { role: "assistant", content: r.final.text }] });
      fails = fails.concat(grade(follow, c.followUp.check).map((f) => `follow-up: ${f}`));
    }
    if (c.after) await db.exec(c.after);
    await db.exec("delete from pending_actions");
    const ok = fails.length === 0;
    if (ok) pass++;
    const last = follow ?? r;
    log(`${ok ? "PASS" : "FAIL"} #${c.id} [${c.group}] ${(r.ms / 1000).toFixed(1)}s ${r.final?.model ?? "-"} tools=${r.tools.join(",")} ${fails.join(" | ")}`);
    rows.push(`### ${ok ? "✅" : "❌"} ${c.id}. [${c.group}] ${c.q}\n` +
      `*as of ${c.asOf} · ${r.final?.model ?? "no model"} · ${(r.ms / 1000).toFixed(1)}s · tools: ${r.tools.join(", ") || "none"} · figures checked: ${r.final?.grounding.checked ?? 0}, self-corrections: ${r.final?.grounding.corrections ?? 0}*` +
      (c.before ? `\n\n**Data changed before asking:** \`${c.before}\`` : "") +
      `\n\n${(r.final?.text ?? `ERROR: ${r.error}`).split("\n").map((l) => `> ${l}`).join("\n")}` +
      (r.final?.actions.length ? `\n\n**Proposed actions:** ${r.final.actions.map((a) => `${a.kind} ${JSON.stringify(a.payload)}`).join("; ")}` : "") +
      (follow ? `\n\n**Follow-up:** ${c.followUp!.q}\n\n${(follow.final?.text ?? follow.error).split("\n").map((l) => `> ${l}`).join("\n")}` : "") +
      (fails.length ? `\n\n**Failed checks:** ${fails.join("; ")}` : "") + "\n");
    await new Promise((res) => setTimeout(res, 3000)); // stay under free-tier rate limits
    void last;
  }
  const out = join(process.cwd(), "..", "docs");
  mkdirSync(out, { recursive: true });
  writeFileSync(join(out, pick.length ? "copilot-eval-partial.md" : "copilot-eval.md"),
    `# Copilot evaluation — ${pass}/${cases.length} passed\n\nRun: ${new Date().toISOString()} · isolated in-memory database seeded from the original workbook · real Gemini calls via the production agent code.\n\n` +
    `Each case lists the question, the as-of date, the tools the agent called, the answer, and the automated checks (expected numbers/phrases, required tools, action payloads, and the grounding verifier).\n\n${rows.join("\n---\n\n")}`);
  log(`\n${pass}/${cases.length} passed`);
  await db.close();
})();
