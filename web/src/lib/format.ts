export const inr = (v: number | null | undefined, opts?: { compact?: boolean }): string => {
  if (v === null || v === undefined || Number.isNaN(v)) return "—";
  if (v < 0) return `−${inr(-v, opts)}`;
  if (opts?.compact && Math.abs(v) >= 100000) return `₹${(v / 100000).toFixed(2).replace(/\.?0+$/, "")}L`;
  if (opts?.compact && Math.abs(v) >= 1000) return `₹${(v / 1000).toFixed(1).replace(/\.0$/, "")}K`;
  return `₹${Math.round(v).toLocaleString("en-IN")}`;
};

export const num = (v: number | null | undefined, digits = 0) =>
  v === null || v === undefined || Number.isNaN(v)
    ? "—"
    : Number(v).toLocaleString("en-IN", { maximumFractionDigits: digits, minimumFractionDigits: 0 });

export const pct = (v: number | null | undefined, digits = 1) =>
  v === null || v === undefined || Number.isNaN(v) ? "—" : `${(v * 100).toFixed(digits)}%`;

export const signed = (v: number, digits = 0) => (v > 0 ? `+${num(v, digits)}` : num(v, digits));

export const fmtDate = (d: string | null | undefined) => {
  if (!d) return "—";
  const dt = new Date(`${d.slice(0, 10)}T00:00:00Z`);
  return dt.toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });
};

export const fmtShort = (d: string) => {
  const dt = new Date(`${d.slice(0, 10)}T00:00:00Z`);
  return dt.toLocaleDateString("en-GB", { day: "numeric", month: "short", timeZone: "UTC" });
};

/** Fixed colour per campaign (colour follows the entity, never its rank). */
export const CAMPAIGN_COLORS: Record<string, string> = {
  C01: "var(--series-1)",
  C02: "var(--series-2)",
  C03: "var(--series-3)",
  C04: "var(--series-4)",
  C05: "var(--series-5)",
  C06: "var(--series-6)",
  C07: "var(--series-7)",
};
export const campaignColor = (id: string | null | undefined) => (id && CAMPAIGN_COLORS[id]) || "var(--series-other)";
