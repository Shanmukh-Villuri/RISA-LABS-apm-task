/**
 * Safe arithmetic evaluator for the copilot's `calculate` tool (no eval).
 * Supports plain numbers (no thousands separators; 12% = 0.12), + - * / ^, parentheses,
 * unary minus, and min/max/round/abs/sqrt/sum/avg functions.
 */
type Tok = { t: "num"; v: number } | { t: "op"; v: string } | { t: "fn"; v: string } | { t: "(" } | { t: ")" } | { t: "," };

const FNS: Record<string, (...a: number[]) => number> = {
  min: Math.min, max: Math.max, abs: Math.abs, sqrt: Math.sqrt,
  round: (x, d = 0) => Math.round(x * 10 ** d) / 10 ** d,
  sum: (...a) => a.reduce((s, x) => s + x, 0),
  avg: (...a) => a.reduce((s, x) => s + x, 0) / a.length,
};

function tokenize(src: string): Tok[] {
  const out: Tok[] = [];
  const s = src.replace(/₹|inr|rs\.?/gi, "").trim();
  let i = 0;
  while (i < s.length) {
    const c = s[i];
    if (/\s/.test(c)) { i++; continue; }
    if (/[0-9.]/.test(c)) {
      let j = i;
      while (j < s.length && /[0-9.]/.test(s[j])) j++;
      const raw = s.slice(i, j);
      let v = Number(raw);
      if (Number.isNaN(v)) throw new Error(`Bad number "${raw}"`);
      i = j;
      if (s[i] === "%") { v = v / 100; i++; }
      out.push({ t: "num", v });
      continue;
    }
    if (/[a-z]/i.test(c)) {
      let j = i;
      while (j < s.length && /[a-z]/i.test(s[j])) j++;
      const name = s.slice(i, j).toLowerCase();
      if (!FNS[name]) throw new Error(`Unknown function "${name}"`);
      out.push({ t: "fn", v: name });
      i = j;
      continue;
    }
    if ("+-*/^".includes(c)) { out.push({ t: "op", v: c }); i++; continue; }
    if (c === "(") { out.push({ t: "(" }); i++; continue; }
    if (c === ")") { out.push({ t: ")" }); i++; continue; }
    if (c === ",") { out.push({ t: "," }); i++; continue; }
    throw new Error(`Unexpected character "${c}"`);
  }
  return out;
}

export function calculate(expr: string): number {
  if (expr.length > 500) throw new Error("Expression too long.");
  const toks = tokenize(expr);
  let p = 0;
  const peek = () => toks[p];
  const next = () => toks[p++];

  function primary(): number {
    const t = next();
    if (!t) throw new Error("Unexpected end of expression.");
    if (t.t === "num") return t.v;
    if (t.t === "op" && t.v === "-") return -factor();
    if (t.t === "op" && t.v === "+") return factor();
    if (t.t === "(") {
      const v = expression();
      if (next()?.t !== ")") throw new Error("Missing closing parenthesis.");
      return v;
    }
    if (t.t === "fn") {
      if (next()?.t !== "(") throw new Error(`Expected "(" after ${t.v}`);
      const args: number[] = [];
      if (peek()?.t !== ")") {
        args.push(expression());
        while (peek()?.t === ",") { next(); args.push(expression()); }
      }
      if (next()?.t !== ")") throw new Error("Missing closing parenthesis.");
      return FNS[t.v](...args);
    }
    throw new Error("Unexpected token.");
  }
  function factor(): number {
    const base = primary();
    const t = peek();
    if (t?.t === "op" && t.v === "^") { next(); return base ** factor(); }
    return base;
  }
  function term(): number {
    let v = factor();
    for (let t = peek(); t?.t === "op" && (t.v === "*" || t.v === "/"); t = peek()) {
      next();
      const r = factor();
      if (t.v === "/" && r === 0) throw new Error("Division by zero.");
      v = t.v === "*" ? v * r : v / r;
    }
    return v;
  }
  function expression(): number {
    let v = term();
    for (let t = peek(); t?.t === "op" && (t.v === "+" || t.v === "-"); t = peek()) {
      next();
      const r = term();
      v = t.v === "+" ? v + r : v - r;
    }
    return v;
  }
  const v = expression();
  if (p !== toks.length) throw new Error("Unexpected trailing input.");
  if (!Number.isFinite(v)) throw new Error("Result is not a finite number.");
  return v;
}
