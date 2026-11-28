/**
 * Column metadata for the source-data editor. Only these tables/columns can be
 * edited through the app; values are validated and cast by type before writing.
 * `key` is the business ID: editing a row updates every import-retry copy with
 * the same ID so duplicates stay identical (and stay de-duplicated in views).
 */
export type ColType = "text" | "int" | "date" | "timestamp" | "bool";

export interface TableMeta {
  table: string;
  label: string;
  key: string;
  description: string;
  orderBy: string;
  searchable: string[];
  columns: { name: string; type: ColType; required?: boolean; options?: string[] }[];
}

const CAMPAIGN_IDS = ["C01", "C02", "C03", "C04", "C05", "C06", "C07"];

export const SOURCE_TABLES: TableMeta[] = [
  {
    table: "src_campaign_daily", label: "Daily marketing", key: "activity_id", orderBy: "activity_date desc, campaign_id",
    description: "Anonymous daily platform counts and net posted spend per campaign.",
    searchable: ["activity_id", "campaign_id", "campaign_name", "platform"],
    columns: [
      { name: "activity_id", type: "text", required: true },
      { name: "campaign_id", type: "text", required: true, options: CAMPAIGN_IDS },
      { name: "campaign_name", type: "text" },
      { name: "activity_date", type: "date", required: true },
      { name: "impressions", type: "int" }, { name: "clicks", type: "int" }, { name: "reported_reach", type: "int" },
      { name: "landing_page_sessions", type: "int" }, { name: "registration_starts", type: "int" },
      { name: "marketing_spend_inr", type: "int" },
      { name: "platform", type: "text" }, { name: "owner_id", type: "text" }, { name: "owner_name", type: "text" },
    ],
  },
  {
    table: "src_targets", label: "Targets", key: "target_version", orderBy: "effective_at",
    description: "Dated full versions of the target plan and approved budget.",
    searchable: ["target_version"],
    columns: [
      { name: "target_version", type: "text", required: true },
      { name: "effective_at", type: "timestamp", required: true },
      { name: "identified_external_people_goal", type: "int", required: true },
      { name: "registration_goal", type: "int", required: true },
      { name: "unique_external_visitors_goal", type: "int", required: true },
      { name: "marketing_budget_inr", type: "int", required: true },
    ],
  },
  {
    table: "src_campaigns", label: "Campaigns", key: "campaign_id", orderBy: "campaign_id",
    description: "Campaign definitions (plans, not outcomes).",
    searchable: ["campaign_id", "campaign_name", "channel"],
    columns: [
      { name: "campaign_id", type: "text", required: true }, { name: "campaign_name", type: "text", required: true },
      { name: "channel", type: "text", required: true }, { name: "target_audience", type: "text" }, { name: "objective", type: "text" },
      { name: "owner_id", type: "text" }, { name: "owner_name", type: "text" },
      { name: "created_at", type: "timestamp", required: true }, { name: "planned_start_at", type: "timestamp" }, { name: "planned_end_at", type: "timestamp" },
    ],
  },
  {
    table: "src_people", label: "People", key: "person_id", orderBy: "person_id",
    description: "Identified people. Only person_type = external counts toward goals.",
    searchable: ["person_id", "person_name", "first_campaign_id", "person_type"],
    columns: [
      { name: "person_id", type: "text", required: true }, { name: "person_name", type: "text" },
      { name: "person_type", type: "text", required: true, options: ["external", "internal", "staff", "test"] },
      { name: "first_seen_at", type: "timestamp", required: true },
      { name: "first_touch_source", type: "text", options: ["campaign", "internal_registration", "walk_in", "event_access"] },
      { name: "first_campaign_id", type: "text", options: ["", ...CAMPAIGN_IDS] }, { name: "first_campaign_name", type: "text" },
      { name: "owner_id", type: "text" }, { name: "owner_name", type: "text" },
    ],
  },
  {
    table: "src_lead_interactions", label: "Interest & engagement", key: "interaction_id", orderBy: "occurred_at desc",
    description: "Identified engagement actions (page visit, brochure, question, nurture email, opt-out…).",
    searchable: ["interaction_id", "person_id", "campaign_id", "event_type"],
    columns: [
      { name: "interaction_id", type: "text", required: true }, { name: "person_id", type: "text", required: true },
      { name: "campaign_id", type: "text", options: ["", ...CAMPAIGN_IDS] }, { name: "occurred_at", type: "timestamp", required: true },
      { name: "event_type", type: "text", required: true, options: ["page_visit", "brochure_download", "registration_start", "event_question_submitted", "nurture_email_sent", "nurture_email_opened", "nurture_email_clicked", "opted_out"] },
      { name: "detail", type: "text" }, { name: "person_name", type: "text" }, { name: "campaign_name", type: "text" },
    ],
  },
  {
    table: "src_registrations", label: "Registrations", key: "registration_id", orderBy: "registered_at desc",
    description: "One row per registration; campaign_id is the recorded acquisition source.",
    searchable: ["registration_id", "person_id", "campaign_id", "person_name"],
    columns: [
      { name: "registration_id", type: "text", required: true }, { name: "person_id", type: "text", required: true },
      { name: "campaign_id", type: "text", options: ["", ...CAMPAIGN_IDS] }, { name: "registered_at", type: "timestamp", required: true },
      { name: "person_name", type: "text" }, { name: "campaign_name", type: "text" },
    ],
  },
  {
    table: "src_registration_history", label: "Registration status history", key: "history_id", orderBy: "effective_at desc",
    description: "Full-state status versions; the latest version at the selected date wins.",
    searchable: ["history_id", "registration_id", "person_id", "status"],
    columns: [
      { name: "history_id", type: "text", required: true }, { name: "registration_id", type: "text", required: true },
      { name: "status", type: "text", required: true, options: ["interested", "confirmed", "cancelled", "waitlisted"] },
      { name: "effective_at", type: "timestamp", required: true }, { name: "person_id", type: "text" }, { name: "campaign_id", type: "text" },
    ],
  },
  {
    table: "src_checkins", label: "Check-ins", key: "event_id", orderBy: "occurred_at desc",
    description: "Admission observations. Only admitted + verified records of external people count as visits.",
    searchable: ["event_id", "person_id", "registration_id", "campaign_id", "result"],
    columns: [
      { name: "event_id", type: "text", required: true }, { name: "person_id", type: "text" }, { name: "registration_id", type: "text" },
      { name: "campaign_id", type: "text", options: ["", ...CAMPAIGN_IDS] }, { name: "occurred_at", type: "timestamp", required: true },
      { name: "result", type: "text", required: true, options: ["admitted", "denied", "pending"] },
      { name: "verification", type: "text", required: true, options: ["verified", "unverified"] },
      { name: "source", type: "text", options: ["scanner", "manual"] }, { name: "person_name", type: "text" },
    ],
  },
];

export const tableMeta = (t: string) => SOURCE_TABLES.find((m) => m.table === t);

/** Validate + cast a raw form value for a column. Throws a readable error. */
export function castValue(type: ColType, raw: unknown, required = false): unknown {
  const s = raw === null || raw === undefined ? "" : String(raw).trim();
  if (s === "") {
    if (required) throw new Error("This field is required.");
    return null;
  }
  switch (type) {
    case "int": {
      if (!/^-?\d+$/.test(s)) throw new Error(`"${s}" is not a whole number.`);
      return Number(s);
    }
    case "date": {
      if (!/^\d{4}-\d{2}-\d{2}$/.test(s) || Number.isNaN(Date.parse(s))) throw new Error(`"${s}" is not a date (YYYY-MM-DD).`);
      return s;
    }
    case "timestamp": {
      const v = s.replace(" ", "T");
      if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(:\d{2})?$/.test(v) || Number.isNaN(Date.parse(v))) throw new Error(`"${s}" is not a timestamp (YYYY-MM-DDTHH:MM, IST).`);
      return v.length === 16 ? `${v}:00` : v;
    }
    case "bool":
      return ["true", "1", "yes"].includes(s.toLowerCase());
    default:
      return s;
  }
}
