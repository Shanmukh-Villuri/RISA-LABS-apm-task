/**
 * Grounding verifier: every figure in the copilot's answer must be traceable to
 * a tool result (or calculator output) from this conversation, the user's own
 * words, or the system prompt. Unverified figures are sent back to the model to
 * fix; if they persist, the answer is shown with a visible warning.
 */

const MONTHS = "jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec";

/** Collect every number appearing anywhere in a value (numbers and numeric strings). */
export function collectNumbers(v: unknown, out: number[] = []): number[] {
  if (v === null || v === undefined) return out;
  if (typeof v === "number") {
    if (Number.isFinite(v)) out.push(v);
  } else if (typeof v === "string") {
    for (const m of v.replace(/(\d),(?=\d)/g, "$1").matchAll(/-?\d+(?:\.\d+)?/g)) out.push(Number(m[0]));
  } else if (Array.isArray(v)) {
    for (const x of v) collectNumbers(x, out);
  } else if (typeof v === "object") {
    for (const x of Object.values(v as Record<string, unknown>)) collectNumbers(x, out);
  }
  return out;
}

export interface Figure { raw: string; value: number; percent: boolean }

/** Extract the figures a reader would treat as data claims. */
export function extractFigures(text: string): Figure[] {
  let t = text
    .replace(/\b\d{4}-\d{2}-\d{2}\b/g, " ")                                   // ISO dates
    .replace(new RegExp(`\\b\\d{1,2}(st|nd|rd|th)?\\s+(${MONTHS})[a-z]*\\b`, "gi"), " ") // 12 April
    .replace(new RegExp(`\\b(${MONTHS})[a-z]*\\s+\\d{1,2}\\b`, "gi"), " ")              // April 12
    .replace(/\b(19|20)\d{2}\b/g, " ")                                          // years
    .replace(/\b[A-Z]{1,3}\d+\b/g, " ")                                         // ids: C02, T04, I5
    .replace(/#\d+/g, " ")                                                      // task #11
    .replace(/\b\d{1,2}:\d{2}\b/g, " ")                                         // clock times
    .replace(/\b(week|day|days|weeks|step|rank|top|tier|phase|version|v)\s*\d+\b/gi, " ");
  t = t.replace(/(\d),(?=\d)/g, "$1");
  const out: Figure[] = [];
  for (const m of t.matchAll(/(₹\s?)?(-?\d+(?:\.\d+)?)\s*(%|L\b|lakh|K\b|k\b|x\b|×)?/gi)) {
    const n = Number(m[2]);
    if (!Number.isFinite(n)) continue;
    const suffix = (m[3] ?? "").toLowerCase();
    let value = n;
    if (suffix === "l" || suffix === "lakh") value = n * 100000;
    if (suffix === "k") value = n * 1000;
    const percent = suffix === "%";
    // Small bare integers (counts like "two campaigns", "top 3") are not data claims.
    if (!percent && !m[1] && Number.isInteger(n) && Math.abs(n) <= 10 && !suffix) continue;
    out.push({ raw: m[0].trim(), value, percent });
  }
  return out;
}

function matches(f: Figure, allowed: number[]): boolean {
  const x = f.value;
  for (const a of allowed) {
    if (f.percent) {
      // 35.4% may come from a ratio 0.354 or a percent value 35.4
      if (Math.abs(a - x / 100) <= 0.0006 || Math.abs(a - x) <= 0.06) return true;
      if (Math.abs(a * 100 - x) <= 0.051) return true;
    } else {
      const tol = Math.max(0.51, Math.abs(x) * 0.005);
      if (Math.abs(a - x) <= tol || Math.abs(Math.abs(a) - Math.abs(x)) <= tol) return true;
    }
  }
  return false;
}

export function verifyGrounding(answer: string, sources: unknown[]) {
  const allowed = collectNumbers(sources);
  const figures = extractFigures(answer);
  const unverified = figures.filter((f) => !matches(f, allowed)).map((f) => f.raw);
  return { checked: figures.length, unverified: [...new Set(unverified)] };
}
