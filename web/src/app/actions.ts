"use server";

import { readFileSync } from "node:fs";
import { join } from "node:path";
import { revalidatePath } from "next/cache";
import { getDb } from "@/lib/db";
import * as m from "@/lib/mutations";

/**
 * Server actions for the UI. No authentication: this is a demo command centre
 * that reviewers are expected to edit (see README → Known limitations).
 */
type Result<T = unknown> = { ok: true; data?: T } | { ok: false; error: string };

async function run<T>(fn: () => Promise<T>): Promise<Result<T>> {
  try {
    const data = await fn();
    revalidatePath("/", "layout");
    return { ok: true, data: JSON.parse(JSON.stringify(data ?? null)) };
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : String(e) };
  }
}

export async function createTaskAction(input: m.TaskInput) {
  return run(async () => m.createTask(await getDb(), input, "user"));
}
export async function updateTaskAction(id: number, patch: m.TaskInput) {
  return run(async () => m.updateTask(await getDb(), id, patch, "user"));
}
export async function deleteTaskAction(id: number) {
  return run(async () => m.deleteTask(await getDb(), id, "user"));
}
export async function updateCampaignOpsAction(id: string, patch: { status?: string; budget_allocation_inr?: number | null; notes?: string | null }) {
  return run(async () => m.updateCampaignOps(await getDb(), id, patch, "user"));
}
export async function updateInitiativeAction(id: number, patch: Record<string, unknown>) {
  return run(async () => m.updateInitiative(await getDb(), id, patch, "user"));
}
export async function updateAssumptionAction(key: string, value: number) {
  return run(async () => m.updateAssumption(await getDb(), key, value, "user"));
}
export async function updateSourceRowAction(table: string, rowId: number, values: Record<string, unknown>) {
  return run(async () => m.updateSourceRow(await getDb(), table, rowId, values, "user"));
}
export async function insertSourceRowAction(table: string, values: Record<string, unknown>) {
  return run(async () => m.insertSourceRow(await getDb(), table, values, "user"));
}
export async function deleteSourceRowAction(table: string, rowId: number) {
  return run(async () => m.deleteSourceRow(await getDb(), table, rowId, "user"));
}
export async function resetSourceDataAction() {
  return run(async () => m.resetSourceData(await getDb(), "user"));
}
export async function resetAppDataAction() {
  return run(async () => {
    const db = await getDb();
    await db.exec(readFileSync(join(process.cwd(), "db", "app_seed.sql"), "utf8"));
    await m.audit(db, "user", "app_data", null, "reset", "Restored demo plan data (tasks, initiatives, allocations, assumptions)");
  });
}
