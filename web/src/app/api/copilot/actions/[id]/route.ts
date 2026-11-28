import { revalidatePath } from "next/cache";
import { getDb } from "@/lib/db";
import { resolveAction } from "@/lib/copilot/actions";

export const dynamic = "force-dynamic";

/** POST { decision: "confirm" | "reject" } — the human step of the insight-to-action loop. */
export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { decision } = (await req.json().catch(() => ({}))) as { decision?: string };
  if (decision !== "confirm" && decision !== "reject") return Response.json({ error: "decision must be confirm or reject" }, { status: 400 });
  const db = await getDb();
  try {
    const res = await resolveAction(db, id, decision);
    // Leave a trace in the conversation so follow-up questions know what happened.
    const [a] = await db.query<{ thread_id: string | null; summary: string }>("select thread_id, summary from pending_actions where id = $1", [id]);
    if (a?.thread_id) {
      const r = res.result as { id?: number } | undefined;
      await db.query("insert into chat_messages (thread_id, role, content, meta) values ($1, 'assistant', $2, $3::text::jsonb)", [
        a.thread_id,
        decision === "confirm"
          ? `✅ The user confirmed: ${a.summary}${r?.id ? ` (task #${r.id})` : ""}. The change is now saved.`
          : `✖️ The user rejected the proposal: ${a.summary}. Nothing was changed.`,
        JSON.stringify({ system_note: true, action_id: id }),
      ]);
    }
    revalidatePath("/", "layout");
    return Response.json({ ok: true, ...res });
  } catch (e) {
    return Response.json({ ok: false, error: String((e as Error).message ?? e) }, { status: 400 });
  }
}
