import { randomUUID } from "node:crypto";
import { getDb } from "@/lib/db";
import { getEvent } from "@/lib/metrics";
import { runAgent, type AgentEvent } from "@/lib/copilot/agent";

export const dynamic = "force-dynamic";
export const maxDuration = 120;

/**
 * POST { threadId?, message, asOf?, page? } -> NDJSON stream of agent events.
 * The conversation (user + assistant messages, tool trace, proposed actions) is persisted.
 */
export async function POST(req: Request) {
  const body = (await req.json().catch(() => ({}))) as { threadId?: string; message?: string; asOf?: string; page?: string };
  const message = String(body.message ?? "").trim();
  if (!message) return Response.json({ error: "Empty message." }, { status: 400 });
  if (message.length > 2000) return Response.json({ error: "Message too long (max 2000 characters)." }, { status: 400 });

  const db = await getDb();
  const ev = await getEvent(db);
  const asOf = /^\d{4}-\d{2}-\d{2}$/.test(String(body.asOf ?? "")) ? String(body.asOf) : ev.history_end;
  let threadId = body.threadId && /^[\w-]{8,64}$/.test(body.threadId) ? body.threadId : null;
  if (threadId) {
    const [t] = await db.query("select id from chat_threads where id = $1", [threadId]);
    if (!t) threadId = null;
  }
  if (!threadId) {
    threadId = randomUUID();
    await db.query("insert into chat_threads (id, title) values ($1, $2)", [threadId, message.slice(0, 80)]);
  }
  const history = await db.query<{ role: "user" | "assistant"; content: string }>(
    "select role, content from chat_messages where thread_id = $1 order by id", [threadId]);
  await db.query("insert into chat_messages (thread_id, role, content, meta) values ($1, 'user', $2, $3::text::jsonb)",
    [threadId, message, JSON.stringify({ as_of: asOf, page: body.page ?? "/" })]);

  const enc = new TextEncoder();
  const tid = threadId;
  const stream = new ReadableStream({
    async start(controller) {
      const send = (o: unknown) => controller.enqueue(enc.encode(`${JSON.stringify(o)}\n`));
      send({ type: "thread", threadId: tid });
      try {
        await runAgent({
          db, asOf, page: body.page ?? "/", threadId: tid, history, message,
          emit: async (e: AgentEvent) => {
            if (e.type === "final") {
              const [row] = await db.query<{ id: number }>(
                "insert into chat_messages (thread_id, role, content, meta) values ($1, 'assistant', $2, $3::text::jsonb) returning id",
                [tid, e.text, JSON.stringify({
                  as_of: asOf, model: e.model, steps: e.steps, actions: e.actions, grounding: e.grounding,
                  trace: e.trace.map((t) => ({ name: t.name, args: t.args, ok: t.ok, ms: t.ms, result: t.result })),
                })]);
              send({ ...e, messageId: row.id, trace: e.trace.map((t) => ({ name: t.name, args: t.args, ok: t.ok, ms: t.ms, result: t.result })) });
            } else if (e.type === "error") {
              await db.query("insert into chat_messages (thread_id, role, content, meta) values ($1, 'assistant', $2, $3::text::jsonb)",
                [tid, `⚠️ ${e.text}`, JSON.stringify({ error: true })]);
              send(e);
            } else send(e);
          },
        });
      } catch (err) {
        send({ type: "error", text: String((err as Error).message ?? err) });
      } finally {
        controller.close();
      }
    },
  });
  return new Response(stream, { headers: { "content-type": "application/x-ndjson; charset=utf-8", "cache-control": "no-store" } });
}

/** GET -> recent threads */
export async function GET() {
  const db = await getDb();
  const rows = await db.query("select t.id, t.title, t.created_at::text, (select count(*)::int from chat_messages m where m.thread_id = t.id) messages from chat_threads t order by t.created_at desc limit 30");
  return Response.json({ threads: rows });
}
