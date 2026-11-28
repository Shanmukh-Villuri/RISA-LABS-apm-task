/**
 * Copilot tools. Each tool is a thin wrapper over the SAME metric functions the
 * dashboard uses, so the copilot and the UI can never disagree on a number.
 */
import type { Db } from "../db";
import {
  compareSnapshots, findBottlenecks, getAssumptions, getCampaignMetrics, getDailySeries, getDataQuality, getEvent, getOverview,
  getTotals, phaseOf, type CampaignMetrics,
} from "../metrics";
import { simBasis, simulateMoves } from "../simulate";
import { calculate } from "./calc";
import { runReadOnlySql } from "./sql";
import { dictionaryPayload } from "./dictionary";
import { ACTION_TYPES, proposeAction } from "./actions";

const DATE = { type: "string", description: "As-of date YYYY-MM-DD (end of that day, IST). Omit to use the date selected in the app." };

export const TOOL_DECLARATIONS = [
  {
    name: "get_overview",
    description: "Portfolio snapshot at a date: targets in force, funnel totals (identified people, high-intent people, registrants, confirmed, cancelled, waitlisted, never-confirmed, verified visitors, registered vs walk-in visitors, two-day visitors, manual-desk-only visitors, spend, anonymous platform counts), conversion rates, progress vs goals, pace vs plan curve, and (pre-event) projections with the assumptions used.",
    parametersJsonSchema: { type: "object", properties: { as_of: DATE } },
  },
  {
    name: "get_campaign_metrics",
    description: "Per-campaign scorecard at a date: spend, allocation (plan), identified people, high-intent share, registrants, confirmed, cancelled, waitlisted, opt-outs, visitors, rates, cost per registrant / high-intent / visitor, efficiency index, and the rule verdict with reasons. Includes an 'Unattributed' row (walk-ins / no campaign).",
    parametersJsonSchema: {
      type: "object",
      properties: { as_of: DATE, campaign_ids: { type: "array", items: { type: "string" }, description: "Optional filter, e.g. ['C02','C05']." } },
    },
  },
  {
    name: "compare_periods",
    description: "What changed between two dates: per-campaign deltas (spend, identified, high-intent, registrants, confirmed, cancelled, waitlisted, opt-outs, visitors), period cost per registrant, verdict changes, and portfolio deltas. Use for trends and 'what is driving the change' questions.",
    parametersJsonSchema: { type: "object", properties: { from_date: { type: "string" }, to_date: { type: "string" } }, required: ["from_date", "to_date"] },
  },
  {
    name: "get_time_series",
    description: "Daily or weekly series up to as_of for one metric, for the portfolio or one campaign. Metrics: spend_inr, impressions, clicks, landing_page_sessions, anon_registration_starts, new_people, new_registrants, confirmed_delta, new_visitors. Returns per-period values and a running cumulative.",
    parametersJsonSchema: {
      type: "object",
      properties: {
        metric: { type: "string", enum: ["spend_inr", "impressions", "clicks", "landing_page_sessions", "anon_registration_starts", "new_people", "new_registrants", "confirmed_delta", "new_visitors"] },
        as_of: DATE,
        campaign_id: { type: "string", description: "Optional campaign filter, or 'UNATTRIBUTED'." },
        granularity: { type: "string", enum: ["day", "week"] },
        start_date: { type: "string", description: "Optional start date YYYY-MM-DD." },
      },
      required: ["metric"],
    },
  },
  {
    name: "find_bottlenecks",
    description: "For each campaign, the funnel stage where it under-performs the portfolio most (CTR, high-intent share, lead→registrant, registrant→confirmed, registrant→visitor).",
    parametersJsonSchema: { type: "object", properties: { as_of: DATE } },
  },
  {
    name: "get_targets_history",
    description: "All target plan versions with their effective dates (identified people, registration, visitor goals and marketing budget).",
    parametersJsonSchema: { type: "object", properties: {} },
  },
  {
    name: "list_tasks",
    description: "Tasks with owner, campaign, initiative, due date, status, priority and source. Optional filters. 'overdue_as_of' flags tasks not done with due_date before that date.",
    parametersJsonSchema: {
      type: "object",
      properties: {
        status: { type: "string", enum: ["todo", "in_progress", "blocked", "done", "open", "all"] },
        owner_id: { type: "string" }, campaign_id: { type: "string" }, overdue_as_of: { type: "string" },
      },
    },
  },
  {
    name: "list_initiatives",
    description: "The ranked strategy bets (initiatives): concept, bet, status, owner, linked campaigns, confidence, expected visitors (base/stretch), budget, KPIs and scale/change/stop rules, plus open task counts.",
    parametersJsonSchema: { type: "object", properties: {} },
  },
  {
    name: "get_assumptions",
    description: "Planning assumptions and decision-rule thresholds (all editable app values, NOT source facts), with rationale. Also lists the team (owner ids and names).",
    parametersJsonSchema: { type: "object", properties: {} },
  },
  {
    name: "simulate_reallocation",
    description: "Estimate the net visitor effect of moving budget between campaigns, using average cost per visitor (observed after the event, predicted before it) and a diminishing-returns penalty on added spend. Planning aid, not causal.",
    parametersJsonSchema: {
      type: "object",
      properties: {
        as_of: DATE,
        moves: { type: "array", items: { type: "object", properties: { from: { type: "string" }, to: { type: "string" }, amount_inr: { type: "number" } }, required: ["from", "to", "amount_inr"] } },
        diminishing_returns: { type: "number", description: "Optional, e.g. 0.3 = added spend costs 30% more per visitor than average. Defaults to the assumption." },
      },
      required: ["moves"],
    },
  },
  {
    name: "get_data_quality",
    description: "What was de-duplicated or excluded at a date: import-retry duplicates per table, internal/staff/test people, their admissions, non-counted check-in attempts, repeat admissions, vendor credits, re-confirmations.",
    parametersJsonSchema: { type: "object", properties: { as_of: DATE } },
  },
  {
    name: "get_data_dictionary",
    description: "Metric definitions, the read-only SQL schema, and the list of things the data does NOT contain. Call before answering anything you are unsure the data supports.",
    parametersJsonSchema: { type: "object", properties: {} },
  },
  {
    name: "run_sql",
    description: "Run ONE read-only SQL SELECT against the cleaned views (v_*), metric functions (fn_*), targets and app tables. Max 200 rows. Use for questions the other tools don't cover. Follow the cleaning rules in the data dictionary.",
    parametersJsonSchema: { type: "object", properties: { query: { type: "string" }, purpose: { type: "string", description: "One line: what this query answers." } }, required: ["query", "purpose"] },
  },
  {
    name: "calculate",
    description: "Evaluate an arithmetic expression exactly (+ - * / ^ parentheses, 12% = 0.12, min/max/round/abs/sqrt/sum/avg). Use for ANY arithmetic not already returned by a tool. No thousands separators in numbers.",
    parametersJsonSchema: { type: "object", properties: { expression: { type: "string" } }, required: ["expression"] },
  },
  {
    name: "propose_action",
    description: "Propose a change for the user to confirm in the UI (nothing is written until they click Confirm). action_type: create_task {title, evidence (REQUIRED: the numbers + as-of date that justify it), description?, owner_id?, campaign_id?, initiative_id?, due_date?, priority?(high|medium|low)}; update_task {task_id, status?, owner_id?, due_date?, priority?, title?, description?}; update_campaign {campaign_id, status?(planned|active|paused|scaling|stopped|completed), budget_allocation_inr?, notes?}; update_initiative {initiative_id, status?, bet?, owner_id?, budget_inr?, expected_visitors?}; update_assumption {key, value}. The payload is validated now; fix errors and retry.",
    parametersJsonSchema: {
      type: "object",
      properties: {
        action_type: { type: "string", enum: [...ACTION_TYPES] },
        payload: { type: "object", description: "Fields for the action type (see description)." },
        summary: { type: "string", description: "One sentence shown to the user on the confirmation card." },
      },
      required: ["action_type", "payload", "summary"],
    },
  },
];

// ------------------------------------------------------------------ executor
export interface ToolContext {
  db: Db;
  asOf: string;          // the date selected in the app
  threadId: string | null;
  proposed: { id: string; kind: string; summary: string; payload: Record<string, unknown> }[];
}

const r1 = (v: number | null | undefined, d = 4) => (v === null || v === undefined ? null : Math.round(v * 10 ** d) / 10 ** d);

function compactCampaign(c: CampaignMetrics) {
  return {
    campaign_id: c.campaign_id ?? "UNATTRIBUTED", name: c.label, channel: c.channel, owner: c.owner_name, run_status: c.status,
    budget_allocation_inr_plan: c.budget_allocation_inr, spend_inr: c.spend_inr, budget_used: r1(c.budget_used),
    impressions: c.impressions, clicks: c.clicks, ctr: r1(c.ctr), landing_page_sessions: c.landing_page_sessions,
    identified_people: c.identified_people, high_intent_people: c.high_intent_people, high_intent_share: r1(c.high_intent_share),
    nurture_emails_sent_people: c.nurture_sent, opted_out: c.opted_out, optout_rate: r1(c.optout_rate),
    registrants: c.registrants, lead_to_registrant: r1(c.lead_to_registrant), confirmed: c.confirmed, cancelled: c.cancelled,
    waitlisted: c.waitlisted, never_confirmed: c.interested_only, drop_rate: r1(c.drop_rate),
    visitors: c.visitors, show_rate: r1(c.show_rate),
    cost_per_registrant: r1(c.cost_per_registrant, 1), cost_per_high_intent: r1(c.cost_per_high_intent, 1), cost_per_visitor: r1(c.cost_per_visitor, 1),
    spend_share: r1(c.spend_share), registrant_share: r1(c.registrant_share), visitor_share: r1(c.visitor_share), efficiency_index: r1(c.efficiency_index, 2),
    verdict: c.verdict.status, verdict_reasons: c.verdict.reasons,
  };
}

async function validDate(ctx: ToolContext, d: unknown): Promise<string> {
  if (d === undefined || d === null || d === "") return ctx.asOf;
  const s = String(d);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(s) || Number.isNaN(Date.parse(s))) throw new Error(`Invalid date "${s}" — use YYYY-MM-DD.`);
  const ev = await getEvent(ctx.db);
  if (s < ev.history_start || s > ev.history_end)
    throw new Error(`Date ${s} is outside the data window ${ev.history_start} to ${ev.history_end}; the data cannot answer for that date.`);
  return s;
}

export async function executeTool(name: string, args: Record<string, unknown>, ctx: ToolContext): Promise<unknown> {
  const { db } = ctx;
  switch (name) {
    case "get_overview": {
      const asOf = await validDate(ctx, args.as_of);
      const o = await getOverview(db, asOf);
      return { ...o, note: o.phase === "pre_event" ? "Visitors are 0 before the event starts; projections are assumption-based." : undefined };
    }
    case "get_campaign_metrics": {
      const asOf = await validDate(ctx, args.as_of);
      const ids = Array.isArray(args.campaign_ids) ? (args.campaign_ids as string[]).map((s) => s.toUpperCase()) : null;
      const rows = await getCampaignMetrics(db, asOf);
      const ev = await getEvent(db);
      const out = rows.filter((r) => !ids || ids.includes(r.campaign_id ?? "UNATTRIBUTED")).map(compactCampaign);
      if (ids && out.length === 0) throw new Error(`No campaign matches ${ids.join(", ")}. Known: ${rows.filter((r) => r.campaign_id).map((r) => `${r.campaign_id} ${r.label}`).join("; ")}.`);
      return { as_of: asOf, phase: phaseOf(asOf, ev), campaigns: out };
    }
    case "compare_periods": {
      const from = await validDate(ctx, args.from_date);
      const to = await validDate(ctx, args.to_date);
      if (from >= to) throw new Error("from_date must be before to_date.");
      return compareSnapshots(db, from, to);
    }
    case "get_time_series": {
      const asOf = await validDate(ctx, args.as_of);
      const metric = String(args.metric);
      const series = await getDailySeries(db, asOf);
      const cid = args.campaign_id ? String(args.campaign_id).toUpperCase() : null;
      const start = args.start_date ? await validDate(ctx, args.start_date) : null;
      const byPeriod = new Map<string, number>();
      for (const s of series) {
        if (cid && (cid === "UNATTRIBUTED" ? s.campaign_id !== null : s.campaign_id !== cid)) continue;
        const v = Number((s as Record<string, unknown>)[metric] ?? NaN);
        if (Number.isNaN(v)) throw new Error(`Unknown metric ${metric}.`);
        let key = s.d;
        if (args.granularity === "week") {
          const dt = new Date(`${s.d}T00:00:00Z`);
          dt.setUTCDate(dt.getUTCDate() - ((dt.getUTCDay() + 6) % 7));
          key = dt.toISOString().slice(0, 10);
        }
        byPeriod.set(key, (byPeriod.get(key) ?? 0) + v);
      }
      let cum = 0;
      const points = [...byPeriod.entries()].sort(([a], [b]) => a.localeCompare(b)).map(([period, value]) => {
        cum += value;
        return { period, value, cumulative: cum };
      }).filter((p) => !start || p.period >= start);
      return { metric, campaign_id: cid ?? "ALL", granularity: args.granularity ?? "day", as_of: asOf, points: points.slice(-120), periods_returned: Math.min(120, points.length) };
    }
    case "find_bottlenecks": {
      const asOf = await validDate(ctx, args.as_of);
      const ev = await getEvent(db);
      const [rows, tot] = await Promise.all([getCampaignMetrics(db, asOf), getTotals(db, asOf)]);
      return { as_of: asOf, bottlenecks: findBottlenecks(rows, tot, phaseOf(asOf, ev)).map((b) => ({ ...b, campaign_rate: r1(b.campaign_rate), portfolio_rate: r1(b.portfolio_rate), gap: r1(b.gap) })) };
    }
    case "get_targets_history":
      return db.query("select target_version, effective_at, identified_external_people_goal, registration_goal, unique_external_visitors_goal, marketing_budget_inr from src_targets order by effective_at");
    case "list_tasks": {
      const where: string[] = [];
      const params: unknown[] = [];
      const st = args.status ? String(args.status) : "all";
      if (st === "open") where.push("t.status <> 'done'");
      else if (st !== "all") { params.push(st); where.push(`t.status = $${params.length}`); }
      if (args.owner_id) { params.push(String(args.owner_id)); where.push(`t.owner_id = $${params.length}`); }
      if (args.campaign_id) { params.push(String(args.campaign_id).toUpperCase()); where.push(`t.campaign_id = $${params.length}`); }
      const overdueAsOf = args.overdue_as_of ? await validDate(ctx, args.overdue_as_of) : ctx.asOf;
      params.push(overdueAsOf);
      const rows = await db.query(
        `select t.id, t.title, t.description, t.status, t.priority, t.due_date, t.owner_id, m.name owner_name, t.campaign_id, t.initiative_id, i.name initiative_name, t.source, t.evidence,
                (t.status <> 'done' and t.due_date < $${params.length}::date) overdue
           from tasks t left join team_members m on m.owner_id = t.owner_id left join initiatives i on i.id = t.initiative_id
          ${where.length ? `where ${where.join(" and ")}` : ""} order by t.status = 'done', t.due_date nulls last, t.id`, params);
      return { overdue_judged_as_of: overdueAsOf, count: rows.length, tasks: rows };
    }
    case "list_initiatives":
      return db.query(`select i.id, i.rank, i.name, i.bet, i.status, i.owner_id, m.name owner_name, i.linked_campaign_ids, i.confidence, i.expected_visitors, i.expected_visitors_stretch, i.budget_inr,
                              i.kpis, i.scale_rule, i.change_rule, i.stop_rule, i.risks, i.dependencies,
                              (select count(*)::int from tasks t where t.initiative_id = i.id and t.status <> 'done') open_tasks
                         from initiatives i left join team_members m on m.owner_id = i.owner_id order by i.rank nulls last`);
    case "get_assumptions": {
      const [assumptions, team] = await Promise.all([
        db.query("select key, value, label, unit, rationale from assumptions order by key"),
        db.query("select owner_id, name, role from team_members order by owner_id"),
      ]);
      return { note: "These are editable plan values and thresholds, not source facts.", assumptions, team };
    }
    case "simulate_reallocation": {
      const asOf = await validDate(ctx, args.as_of);
      const [a, ev] = await Promise.all([getAssumptions(db), getEvent(db)]);
      const rows = await getCampaignMetrics(db, asOf, { assumptions: a, event: ev });
      const phase = phaseOf(asOf, ev);
      const moves = (Array.isArray(args.moves) ? args.moves : []) as { from: string; to: string; amount_inr: number }[];
      if (!moves.length) throw new Error("Provide at least one move {from, to, amount_inr}.");
      const sim = simulateMoves(simBasis(rows, phase, a), moves.map((m) => ({ from: String(m.from).toUpperCase(), to: String(m.to).toUpperCase(), amount_inr: Number(m.amount_inr) })),
        args.diminishing_returns === undefined ? a.sim_diminishing_returns ?? 0.3 : Number(args.diminishing_returns));
      return { as_of: asOf, basis: phase === "pre_event" ? "predicted visitors (assumption-based)" : "observed verified visitors", ...sim };
    }
    case "get_data_quality":
      return getDataQuality(db, await validDate(ctx, args.as_of));
    case "get_data_dictionary":
      return dictionaryPayload();
    case "run_sql": {
      const res = await runReadOnlySql(db, String(args.query ?? ""));
      return { purpose: args.purpose, row_count: res.rows.length, truncated: res.truncated, rows: res.rows };
    }
    case "calculate": {
      const expr = String(args.expression ?? "");
      return { expression: expr, result: calculate(expr) };
    }
    case "propose_action": {
      const payload = (args.payload ?? {}) as Record<string, unknown>;
      const res = await proposeAction(db, ctx.threadId, String(args.action_type), payload, String(args.summary ?? "Proposed change"));
      ctx.proposed.push({ id: res.pending_action_id, kind: String(args.action_type), summary: String(args.summary ?? ""), payload });
      return res;
    }
    default:
      throw new Error(`Unknown tool ${name}.`);
  }
}

/** Short human label for the progress feed in the UI. */
export function toolLabel(name: string, args: Record<string, unknown>): string {
  const d = args.as_of ? ` as of ${args.as_of}` : "";
  switch (name) {
    case "get_overview": return `Reading portfolio overview${d}`;
    case "get_campaign_metrics": return `Reading campaign scorecard${d}${Array.isArray(args.campaign_ids) ? ` (${(args.campaign_ids as string[]).join(", ")})` : ""}`;
    case "compare_periods": return `Comparing ${args.from_date} → ${args.to_date}`;
    case "get_time_series": return `Pulling ${args.granularity ?? "daily"} ${args.metric}${args.campaign_id ? ` for ${args.campaign_id}` : ""}`;
    case "find_bottlenecks": return `Finding funnel bottlenecks${d}`;
    case "get_targets_history": return "Reading target versions";
    case "list_tasks": return "Reading tasks";
    case "list_initiatives": return "Reading strategy bets";
    case "get_assumptions": return "Reading assumptions & thresholds";
    case "simulate_reallocation": return "Simulating budget reallocation";
    case "get_data_quality": return "Checking data exclusions";
    case "get_data_dictionary": return "Checking what the data contains";
    case "run_sql": return `Querying data: ${String(args.purpose ?? "").slice(0, 80)}`;
    case "calculate": return `Calculating ${String(args.expression ?? "").slice(0, 60)}`;
    case "propose_action": return `Drafting action: ${String(args.summary ?? "").slice(0, 80)}`;
    default: return name;
  }
}
