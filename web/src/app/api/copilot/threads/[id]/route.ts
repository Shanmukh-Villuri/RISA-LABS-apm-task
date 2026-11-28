import { getDb } from "@/lib/db";

export const dynamic = "force-dynamic";

/** GET a thread's messages, with the live status of any proposed actions. */
export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const db = await getDb();
  const messages = await db.query<{ id: number; role: string; content: string; meta: Record<string, unknown> | null; created_at: string }>(
    "select id, role, content, meta, created_at::text from chat_messages where thread_id = $1 order by id", [id]);
  const actions = await db.query<{ id: string; status: string; result: unknown }>(
    "select id, status, result from pending_actions where thread_id = $1", [id]);
  const status = Object.fromEntries(actions.map((a) => [a.id, a.status]));
  return Response.json({
    threadId: id,
    messages: messages.map((m) => ({
      ...m,
      meta: m.meta ? {
        ...m.meta,
        actions: ((m.meta.actions as { id: string }[] | undefined) ?? []).map((a) => ({ ...a, status: status[a.id] ?? "pending" })),
      } : null,
    })),
  });
}
