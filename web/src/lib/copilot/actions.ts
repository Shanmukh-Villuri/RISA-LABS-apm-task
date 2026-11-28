/**
 * Human-in-the-loop actions. The copilot can only PROPOSE; a person confirms in
 * the UI, then the change runs through the same validated mutations as the UI
 * (actor = 'copilot') and is audited.
 */
import { randomUUID } from "node:crypto";
import type { Db } from "../db";
import * as m from "../mutations";

export const ACTION_TYPES = ["create_task", "update_task", "update_campaign", "update_initiative", "update_assumption"] as const;
export type ActionType = (typeof ACTION_TYPES)[number];

/** Validate a payload without writing (so the copilot gets errors before the user sees a card). */
async function dryRun(db: Db, kind: ActionType, p: Record<string, unknown>) {
  await db.tx(async (tx) => {
    await execute(tx, kind, p);
    throw new DryRunOk();
  }).catch((e) => {
    if (!(e instanceof DryRunOk)) throw e;
  });
}
class DryRunOk extends Error {}

async function execute(db: Db, kind: ActionType, p: Record<string, unknown>) {
  switch (kind) {
    case "create_task":
      if (!String(p.evidence ?? "").trim()) throw new Error("create_task needs 'evidence': the specific numbers (with as-of date) that justify this task.");
      return m.createTask(db, {
        title: String(p.title ?? ""), description: (p.description as string) ?? null, campaign_id: (p.campaign_id as string) || null,
        initiative_id: p.initiative_id ? Number(p.initiative_id) : null, owner_id: (p.owner_id as string) || null,
        due_date: (p.due_date as string) || null, priority: (p.priority as string) ?? "medium", status: (p.status as string) ?? "todo",
        evidence: (p.evidence as string) ?? null,
      }, "copilot");
    case "update_task": {
      const { task_id, ...patch } = p;
      if (!task_id) throw new Error("update_task needs task_id.");
      return m.updateTask(db, Number(task_id), patch as m.TaskInput, "copilot");
    }
    case "update_campaign": {
      const { campaign_id, ...patch } = p;
      if (!campaign_id) throw new Error("update_campaign needs campaign_id.");
      return m.updateCampaignOps(db, String(campaign_id), patch as { status?: string; budget_allocation_inr?: number | null; notes?: string | null }, "copilot");
    }
    case "update_initiative": {
      const { initiative_id, ...patch } = p;
      if (!initiative_id) throw new Error("update_initiative needs initiative_id.");
      return m.updateInitiative(db, Number(initiative_id), patch, "copilot");
    }
    case "update_assumption":
      if (!p.key || p.value === undefined) throw new Error("update_assumption needs key and value.");
      return m.updateAssumption(db, String(p.key), Number(p.value), "copilot");
    default:
      throw new Error(`Unknown action type ${kind}.`);
  }
}

export async function proposeAction(db: Db, threadId: string | null, kind: string, payload: Record<string, unknown>, summary: string) {
  if (!ACTION_TYPES.includes(kind as ActionType)) throw new Error(`action_type must be one of ${ACTION_TYPES.join(", ")}.`);
  await dryRun(db, kind as ActionType, payload); // surfaces validation errors to the model
  const id = randomUUID();
  await db.query("insert into pending_actions (id, thread_id, kind, payload, summary) values ($1,$2,$3,$4::text::jsonb,$5)",
    [id, threadId, kind, JSON.stringify(payload), summary]);
  return { pending_action_id: id, status: "pending", note: "Shown to the user as a card with Confirm / Reject. Nothing has been changed yet." };
}

export async function resolveAction(db: Db, id: string, decision: "confirm" | "reject") {
  const [a] = await db.query<{ id: string; kind: ActionType; payload: Record<string, unknown>; summary: string; status: string; thread_id: string | null }>(
    "select * from pending_actions where id = $1", [id]);
  if (!a) throw new Error("Action not found.");
  if (a.status !== "pending") throw new Error(`Action already ${a.status}.`);
  if (decision === "reject") {
    await db.query("update pending_actions set status = 'rejected', resolved_at = now() where id = $1", [id]);
    return { status: "rejected", summary: a.summary };
  }
  const result = await db.tx(async (tx) => {
    const r = await execute(tx, a.kind, a.payload);
    await tx.query("update pending_actions set status = 'confirmed', resolved_at = now(), result = $2::text::jsonb where id = $1", [id, JSON.stringify(r ?? null)]);
    return r;
  });
  return { status: "confirmed", summary: a.summary, result };
}
