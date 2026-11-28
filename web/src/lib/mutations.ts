/**
 * All writes go through here — used by the UI (server actions) and by the
 * copilot after a human confirms a proposed action. Every write is validated
 * and recorded in audit_log with the actor.
 */
import type { Db } from "./db";
import { castValue, tableMeta } from "./schema";

export type Actor = "user" | "copilot" | "system";

export async function audit(db: Db, actor: Actor, entity: string, entityId: string | null, action: string, summary: string, before?: unknown, after?: unknown) {
  await db.query(
    "insert into audit_log (actor, entity, entity_id, action, summary, before, after) values ($1,$2,$3,$4,$5,$6::text::jsonb,$7::text::jsonb)",
    [actor, entity, entityId, action, summary, before === undefined ? null : JSON.stringify(before), after === undefined ? null : JSON.stringify(after)],
  );
}

// ------------------------------------------------------------------ tasks
const TASK_STATUS = ["todo", "in_progress", "blocked", "done"];
const PRIORITY = ["high", "medium", "low"];

export interface TaskInput {
  title?: string; description?: string | null; campaign_id?: string | null; initiative_id?: number | null;
  owner_id?: string | null; due_date?: string | null; status?: string; priority?: string; evidence?: string | null;
}

async function validateTask(db: Db, t: TaskInput, creating: boolean) {
  if (creating && !t.title?.trim()) throw new Error("A task needs a title.");
  if (t.title !== undefined && t.title.trim().length > 200) throw new Error("Title is too long (max 200 characters).");
  if (t.status !== undefined && !TASK_STATUS.includes(t.status)) throw new Error(`Status must be one of ${TASK_STATUS.join(", ")}.`);
  if (t.priority !== undefined && !PRIORITY.includes(t.priority)) throw new Error(`Priority must be one of ${PRIORITY.join(", ")}.`);
  if (t.due_date) castValue("date", t.due_date);
  if (t.owner_id) {
    const r = await db.query("select 1 from team_members where owner_id = $1", [t.owner_id]);
    if (!r.length) throw new Error(`Unknown owner ${t.owner_id}.`);
  }
  if (t.campaign_id) {
    const r = await db.query("select 1 from v_campaigns where campaign_id = $1", [t.campaign_id]);
    if (!r.length) throw new Error(`Unknown campaign ${t.campaign_id}.`);
  }
  if (t.initiative_id) {
    const r = await db.query("select 1 from initiatives where id = $1", [t.initiative_id]);
    if (!r.length) throw new Error(`Unknown initiative ${t.initiative_id}.`);
  }
}

export async function createTask(db: Db, t: TaskInput, actor: Actor) {
  await validateTask(db, t, true);
  const [row] = await db.query<{ id: number }>(
    `insert into tasks (title, description, campaign_id, initiative_id, owner_id, due_date, status, priority, source, evidence)
     values ($1,$2,$3,$4,$5,$6::date,$7,$8,$9,$10) returning *`,
    [t.title!.trim(), t.description ?? null, t.campaign_id || null, t.initiative_id || null, t.owner_id || null,
     t.due_date || null, t.status ?? "todo", t.priority ?? "medium", actor === "copilot" ? "copilot" : "manual", t.evidence ?? null],
  );
  await audit(db, actor, "task", String(row.id), "create", `Created task "${t.title}"`, undefined, row);
  return row;
}

export async function updateTask(db: Db, id: number, patch: TaskInput, actor: Actor) {
  await validateTask(db, patch, false);
  const [before] = await db.query("select * from tasks where id = $1", [id]);
  if (!before) throw new Error(`Task ${id} not found.`);
  const fields = ["title", "description", "campaign_id", "initiative_id", "owner_id", "due_date", "status", "priority", "evidence"] as const;
  const sets: string[] = [];
  const params: unknown[] = [];
  for (const f of fields) {
    if (patch[f] === undefined) continue;
    params.push(patch[f] === "" ? null : patch[f]);
    sets.push(`${f} = $${params.length}${f === "due_date" ? "::date" : ""}`);
  }
  if (!sets.length) return before;
  params.push(id);
  const [after] = await db.query(`update tasks set ${sets.join(", ")}, updated_at = now() where id = $${params.length} returning *`, params);
  await audit(db, actor, "task", String(id), "update", `Updated task #${id} (${Object.keys(patch).join(", ")})`, before, after);
  return after;
}

export async function deleteTask(db: Db, id: number, actor: Actor) {
  const [before] = await db.query("delete from tasks where id = $1 returning *", [id]);
  if (!before) throw new Error(`Task ${id} not found.`);
  await audit(db, actor, "task", String(id), "delete", `Deleted task #${id}`, before);
}

// ------------------------------------------------------------------ campaigns
const CAMPAIGN_STATUS = ["planned", "active", "paused", "scaling", "stopped", "completed"];

export async function updateCampaignOps(db: Db, campaignId: string, patch: { status?: string; budget_allocation_inr?: number | null; notes?: string | null }, actor: Actor) {
  const [c] = await db.query("select 1 from v_campaigns where campaign_id = $1", [campaignId]);
  if (!c) throw new Error(`Unknown campaign ${campaignId}.`);
  if (patch.status !== undefined && !CAMPAIGN_STATUS.includes(patch.status)) throw new Error(`Status must be one of ${CAMPAIGN_STATUS.join(", ")}.`);
  if (patch.budget_allocation_inr !== undefined && patch.budget_allocation_inr !== null && (!Number.isFinite(patch.budget_allocation_inr) || patch.budget_allocation_inr < 0))
    throw new Error("Budget allocation must be a non-negative number.");
  const [before] = await db.query("select * from campaign_ops where campaign_id = $1", [campaignId]);
  await db.query(
    `insert into campaign_ops (campaign_id, status, budget_allocation_inr, notes) values ($1, coalesce($2,'active'), $3, $4)
     on conflict (campaign_id) do update set
       status = coalesce($2, campaign_ops.status),
       budget_allocation_inr = case when $5 then $3 else campaign_ops.budget_allocation_inr end,
       notes = case when $6 then $4 else campaign_ops.notes end,
       updated_at = now()`,
    [campaignId, patch.status ?? null, patch.budget_allocation_inr ?? null, patch.notes ?? null,
     patch.budget_allocation_inr !== undefined, patch.notes !== undefined],
  );
  const [after] = await db.query("select * from campaign_ops where campaign_id = $1", [campaignId]);
  const what = Object.entries(patch).map(([k, v]) => `${k} → ${v}`).join(", ");
  await audit(db, actor, "campaign", campaignId, "update", `Campaign ${campaignId}: ${what}`, before, after);
  return after;
}

// ------------------------------------------------------------------ initiatives
const BETS = ["double_down", "test", "deprioritize", "reject"];
const INIT_STATUS = ["proposed", "testing", "scaling", "paused", "stopped", "done"];

export async function updateInitiative(db: Db, id: number, patch: Record<string, unknown>, actor: Actor) {
  const allowed: Record<string, "text" | "int" | "num" | "date"> = {
    name: "text", concept: "text", why_it_works: "text", owner_id: "text", bet: "text", status: "text", rank: "int",
    expected_visitors: "int", expected_visitors_stretch: "int", budget_inr: "int", confidence: "num",
    start_date: "date", end_date: "date", kpis: "text", scale_rule: "text", change_rule: "text", stop_rule: "text",
    test_plan: "text", risks: "text", dependencies: "text",
  };
  const [before] = await db.query("select * from initiatives where id = $1", [id]);
  if (!before) throw new Error(`Initiative ${id} not found.`);
  if (patch.bet !== undefined && !BETS.includes(String(patch.bet))) throw new Error(`Bet must be one of ${BETS.join(", ")}.`);
  if (patch.status !== undefined && !INIT_STATUS.includes(String(patch.status))) throw new Error(`Status must be one of ${INIT_STATUS.join(", ")}.`);
  const sets: string[] = [];
  const params: unknown[] = [];
  for (const [k, v] of Object.entries(patch)) {
    const type = allowed[k];
    if (!type) throw new Error(`Field ${k} cannot be edited.`);
    let val: unknown = v === "" ? null : v;
    if (val !== null && (type === "int" || type === "num")) {
      val = Number(val);
      if (!Number.isFinite(val as number)) throw new Error(`${k} must be a number.`);
    }
    if (val !== null && type === "date") val = castValue("date", val);
    params.push(val);
    sets.push(`${k} = $${params.length}`);
  }
  if (!sets.length) return before;
  params.push(id);
  const [after] = await db.query(`update initiatives set ${sets.join(", ")}, updated_at = now() where id = $${params.length} returning *`, params);
  await audit(db, actor, "initiative", String(id), "update", `Initiative #${id}: ${Object.keys(patch).join(", ")}`, before, after);
  return after;
}

// ------------------------------------------------------------------ assumptions
export async function updateAssumption(db: Db, key: string, value: number, actor: Actor) {
  if (!Number.isFinite(value)) throw new Error("Value must be a number.");
  const [before] = await db.query<{ value: number; unit: string }>("select * from assumptions where key = $1", [key]);
  if (!before) throw new Error(`Unknown assumption ${key}.`);
  if (before.unit === "ratio" && (value < 0 || value > 1.5)) throw new Error("Ratios must be between 0 and 1.5.");
  if (value < 0) throw new Error("Value cannot be negative.");
  const [after] = await db.query("update assumptions set value = $2, updated_at = now() where key = $1 returning *", [key, value]);
  await audit(db, actor, "assumption", key, "update", `Assumption ${key}: ${before.value} → ${value}`, before, after);
  return after;
}

// ------------------------------------------------------------------ source data editor
export async function updateSourceRow(db: Db, table: string, rowId: number, values: Record<string, unknown>, actor: Actor) {
  const meta = tableMeta(table);
  if (!meta) throw new Error("This table cannot be edited.");
  const [before] = await db.query<Record<string, unknown>>(`select * from ${table} where row_id = $1`, [rowId]);
  if (!before) throw new Error("Row not found.");
  const sets: string[] = [];
  const params: unknown[] = [];
  for (const [k, raw] of Object.entries(values)) {
    const col = meta.columns.find((c) => c.name === k);
    if (!col) throw new Error(`Column ${k} cannot be edited.`);
    const v = castValue(col.type, raw, col.required);
    if (col.options && v !== null && !col.options.includes(String(v))) throw new Error(`${k} must be one of: ${col.options.filter(Boolean).join(", ")}.`);
    params.push(v);
    sets.push(`${k} = $${params.length}`);
  }
  if (!sets.length) return { updated: 0 };
  // Keep import-retry copies identical: update every row sharing the business key.
  params.push(before[meta.key]);
  const rows = await db.query(`update ${table} set ${sets.join(", ")} where ${meta.key} = $${params.length} returning row_id`, params);
  await audit(db, actor, table, String(before[meta.key]), "update",
    `${meta.label}: ${meta.key}=${before[meta.key]} ${Object.entries(values).map(([k, v]) => `${k}: ${before[k]} → ${v}`).join("; ")}${rows.length > 1 ? ` (${rows.length} import copies)` : ""}`,
    before, values);
  return { updated: rows.length };
}

export async function insertSourceRow(db: Db, table: string, values: Record<string, unknown>, actor: Actor) {
  const meta = tableMeta(table);
  if (!meta) throw new Error("This table cannot be edited.");
  const cols: string[] = [];
  const params: unknown[] = [];
  for (const col of meta.columns) {
    const v = castValue(col.type, values[col.name], col.required);
    if (col.options && v !== null && !col.options.includes(String(v))) throw new Error(`${col.name} must be one of: ${col.options.filter(Boolean).join(", ")}.`);
    if (v === null) continue;
    cols.push(col.name);
    params.push(v);
  }
  // Fill readable labels the source keeps beside IDs.
  if (table === "src_campaign_daily" && !values.campaign_name) {
    const [c] = await db.query<{ campaign_name: string; owner_id: string; owner_name: string }>("select campaign_name, owner_id, owner_name from v_campaigns where campaign_id = $1", [values.campaign_id]);
    if (c) {
      cols.push("campaign_name", "owner_id", "owner_name");
      params.push(c.campaign_name, c.owner_id, c.owner_name);
    }
  }
  const ph = params.map((_, i) => `$${i + 1}`);
  const [row] = await db.query(`insert into ${table} (${cols.join(",")}) values (${ph.join(",")}) returning *`, params);
  await audit(db, actor, table, String(values[meta.key] ?? ""), "insert", `${meta.label}: added ${meta.key}=${values[meta.key]}`, undefined, row);
  return row;
}

export async function deleteSourceRow(db: Db, table: string, rowId: number, actor: Actor) {
  const meta = tableMeta(table);
  if (!meta) throw new Error("This table cannot be edited.");
  const [before] = await db.query<Record<string, unknown>>(`select * from ${table} where row_id = $1`, [rowId]);
  if (!before) throw new Error("Row not found.");
  const rows = await db.query(`delete from ${table} where ${meta.key} = $1 returning row_id`, [before[meta.key]]);
  await audit(db, actor, table, String(before[meta.key]), "delete", `${meta.label}: deleted ${meta.key}=${before[meta.key]}${rows.length > 1 ? ` (${rows.length} import copies)` : ""}`, before);
  return { deleted: rows.length };
}

export async function resetSourceData(db: Db, actor: Actor) {
  await db.query("select fn_reset_source_data()");
  await audit(db, actor, "source_data", null, "reset", "Reset all source tables to the original workbook");
}
