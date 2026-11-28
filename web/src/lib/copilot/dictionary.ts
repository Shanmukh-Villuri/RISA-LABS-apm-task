/** What the copilot knows about the data model — and what the data cannot tell it. */

export const METRIC_DEFINITIONS = `
METRIC DEFINITIONS (all computed by the app; same numbers as the dashboard)
- As-of date D = end of day D in IST. Rows count only if timestamp < D+1 day (dates <= D). Later outcomes never leak into earlier snapshots.
- Import-retry duplicates (same activity_id / interaction_id / registration_id / history_id / event_id) count once.
- Only person_type = 'external' counts toward goals; internal, staff and test records are excluded.
- Identified people = distinct external person_id with first_seen_at <= D (goal: identified_external_people_goal).
- Registrants = distinct external people with a registration registered_at <= D (goal: registration_goal). Cancelled registrants still count as registrants (they registered).
- Status = latest registration_history version effective <= D: interested | confirmed | cancelled | waitlisted. "Confirmed" = latest status confirmed.
- Verified visitor = distinct external person with at least one check-in result='admitted' AND verification='verified' <= D (goal: unique_external_visitors_goal). Denied / pending / unverified attempts don't count; repeat admissions of one person count once. Walk-in = visitor without a registration.
- Attribution = campaign recorded on the source record: registration.campaign_id for registrants; campaign_id on the person's first verified admission for visitors; people.first_campaign_id for identified people. Empty = unattributed. It is a recorded source relationship, NOT proof of causal impact.
- Spend = net posted ledger amount (debits − credits, vendor credits are negative rows), whole INR, by activity_date. Budget = marketing_budget_inr of the target version in force.
- Anonymous platform counts (impressions, clicks, reported_reach, landing_page_sessions, anonymous registration_starts) are events, not distinct people. Summed reach is NOT unique reach.
- High-intent person = identified external person who downloaded the brochure or submitted an event question. High-intent share = high-intent people / identified people.
- Lead→registrant = registrants / identified people. Drop rate = (cancelled + waitlisted) / registrants. Opt-out rate = opted_out people / identified people.
- Show rate = registered visitors / registrants (only after the event starts). Cost per X = spend / X. Efficiency index = registrant share / spend share.
- Targets change over time: "Attendee launch plan" from 2025-01-15 (3200 people, 2800 registrations, 1800 visitors, ₹2,40,000), "Attendee revised plan" from 2025-03-15 (3600, 3200, 2200, ₹3,00,000) — unless the data has been edited; always check with tools.
- Verdicts (SCALE / WATCH / FIX / STOP / LEARNING) come from thresholds in the assumptions table (rule_*). LEARNING = fewer registrants than rule_min_sample_registrants.
- Budget allocations per campaign, campaign run status, initiatives, tasks and assumptions are APP PLAN DATA (simulated / chosen by the team), not source facts.
`.trim();

export const SQL_SCHEMA = `
READ-ONLY SQL (run_sql) — use the cleaned views, never the src_* tables directly:
- v_campaigns(campaign_id, campaign_name, channel, target_audience, objective, owner_id, owner_name, created_at, planned_start_at, planned_end_at, status, budget_allocation_inr, notes)
- v_campaign_daily(activity_id, activity_date, campaign_id, campaign_name, impressions, clicks, reported_reach, landing_page_sessions, registration_starts, marketing_spend_inr, platform, owner_id)
- v_people(person_id, person_name, person_type, first_seen_at, first_touch_source, first_campaign_id, first_campaign_name, owner_id)
- v_lead_interactions(interaction_id, person_id, campaign_id, occurred_at, event_type, detail)   event_type ∈ page_visit, brochure_download, registration_start, event_question_submitted, nurture_email_sent, nurture_email_opened, nurture_email_clicked, opted_out
- v_registrations(registration_id, person_id, campaign_id, registered_at)
- v_registration_history(history_id, registration_id, person_id, status, effective_at)
- v_checkins(event_id, person_id, registration_id, campaign_id, occurred_at, result, verification, source)
- src_targets(target_version, effective_at, identified_external_people_goal, registration_goal, unique_external_visitors_goal, marketing_budget_inr)
- tasks(id, title, description, campaign_id, initiative_id, owner_id, due_date, status, priority, source, evidence, created_at)
- initiatives(id, rank, name, bet, status, owner_id, linked_campaign_ids text[], confidence, expected_visitors, expected_visitors_stretch, budget_inr, kpis, scale_rule, change_rule, stop_rule)
- assumptions(key, value, label, unit, rationale), campaign_ops(campaign_id, status, budget_allocation_inr, notes), team_members(owner_id, name, role), audit_log(at, actor, entity, entity_id, action, summary)
- Set-returning functions (preferred for as-of numbers): fn_funnel_totals(date), fn_campaign_metrics(date), fn_daily_series(date), fn_registrations_asof(date), fn_visitors_asof(date), fn_external_people_asof(date), fn_targets_asof(date)
Rules for SQL: join v_people and filter person_type='external' for people-based counts; count distinct person_id; for visits require result='admitted' and verification='verified'; for status use the latest history version <= the date (or fn_registrations_asof). Timestamps are IST wall-clock 'timestamp' values. Always LIMIT large outputs.
`.trim();

export const NOT_IN_DATA = [
  "Demographics of people (age, gender, college name, year of study, home city/area, distance to venue).",
  "Ticket price, revenue, or any payment data (the event is modelled as free registration).",
  "Venue capacity, queue times, or why someone was waitlisted / denied at the gate.",
  "Sponsor cash or sponsorship deals (that is the separate sponsor dataset, not loaded here).",
  "Content/creative details of ads, which posts or creators ran, A/B test variants.",
  "Causal / incremental impact of a campaign (attribution is a recorded source, not an experiment).",
  "Unique reach across days (platform reach cannot be de-duplicated across days).",
  "Individual reasons for no-shows or cancellations.",
  "Anything after the data window (2025-01-15 to 2025-04-20) or about the planned Hyderabad edition beyond the plan assumptions.",
];

export function dictionaryPayload() {
  return { metric_definitions: METRIC_DEFINITIONS, sql_schema: SQL_SCHEMA, not_in_data: NOT_IN_DATA };
}
