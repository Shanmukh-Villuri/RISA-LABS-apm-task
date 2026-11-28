import Link from "next/link";
import { Card, CardHeader, PageHeader, Pill, Td, Th } from "@/components/ui";
import { DataGrid, ResetButtons } from "@/components/admin";
import { resolveAsOf } from "@/lib/server";
import { SOURCE_TABLES, tableMeta } from "@/lib/schema";

type SP = { searchParams: Promise<Record<string, string | string[] | undefined>> };
const PAGE = 50;

export default async function DataPage({ searchParams }: SP) {
  const { db, asOf } = await resolveAsOf(searchParams);
  const sp = await searchParams;
  const table = typeof sp.t === "string" && tableMeta(sp.t) ? sp.t : "src_campaign_daily";
  const meta = tableMeta(table)!;
  const q = typeof sp.q === "string" ? sp.q.trim() : "";
  const page = Math.max(1, Number(sp.p ?? 1) || 1);
  const params: unknown[] = [];
  let where = "";
  if (q) {
    params.push(`%${q}%`);
    where = `where ${meta.searchable.map((c) => `${c}::text ilike $1`).join(" or ")}`;
  }
  const [rows, [{ n }], counts, dups, audit] = await Promise.all([
    db.query<Record<string, unknown>>(`select * from ${table} ${where} order by ${meta.orderBy}, row_id limit ${PAGE} offset ${(page - 1) * PAGE}`, params),
    db.query<{ n: number }>(`select count(*)::int n from ${table} ${where}`, params),
    db.query<{ t: string; raw: number; distinct_ids: number }>(
      SOURCE_TABLES.map((m) => `select '${m.table}' t, count(*)::int raw, count(distinct ${m.key})::int distinct_ids from ${m.table}`).join(" union all ")),
    db.query<{ k: string }>(`select ${meta.key}::text k from ${table} group by ${meta.key} having count(*) > 1`),
    db.query<{ id: number; at: string; actor: string; entity: string; action: string; summary: string }>("select id, at::text, actor, entity, action, summary from audit_log order by id desc limit 40"),
  ]);
  const pages = Math.max(1, Math.ceil(n / PAGE));
  const href = (o: Record<string, string | number>) => {
    const p = new URLSearchParams({ asOf, t: table, ...(q ? { q } : {}), p: String(page), ...Object.fromEntries(Object.entries(o).map(([k, v]) => [k, String(v)])) });
    return `/data?${p.toString()}`;
  };

  return (
    <div className="space-y-4">
      <PageHeader
        title="Data"
        description={<>Edit the underlying source records — every dashboard number, verdict and copilot answer recomputes from these tables on the next load. Duplicate import copies are kept (and counted once). Everything is logged below and can be reset.</>}
        right={<ResetButtons />}
      />

      <div className="flex flex-wrap gap-1.5">
        {SOURCE_TABLES.map((m) => {
          const c = counts.find((x) => x.t === m.table);
          return (
            <Link key={m.table} href={`/data?asOf=${asOf}&t=${m.table}`}
              className={`rounded-lg border px-2.5 py-1.5 text-[12px] ${m.table === table ? "border-accent bg-accent-soft font-semibold text-accent" : "border-black/10 bg-surface text-ink-2 hover:text-ink"}`}>
              {m.label} <span className="tabular text-ink-3">{c?.distinct_ids.toLocaleString("en-IN")}{c && c.raw !== c.distinct_ids ? ` (+${c.raw - c.distinct_ids} dup)` : ""}</span>
            </Link>
          );
        })}
      </div>

      <Card>
        <CardHeader
          title={`${meta.label} · ${table}`}
          subtitle={`${meta.description} Business key: ${meta.key}.`}
          right={
            <form className="flex items-center gap-1.5" action="/data">
              <input type="hidden" name="asOf" value={asOf} /><input type="hidden" name="t" value={table} />
              <input name="q" defaultValue={q} placeholder={`Search ${meta.searchable.join(", ")}`} className="w-64 rounded-md border border-black/15 px-2 py-1 text-[12px]" />
              <button className="rounded-md bg-slate-100 px-2 py-1 text-[12px]">Search</button>
            </form>
          }
        />
        <DataGrid meta={meta} rows={rows} dupKeys={dups.map((d) => d.k)} />
        <div className="flex items-center justify-between px-4 py-2.5 text-[12px] text-ink-2">
          <span>{n.toLocaleString("en-IN")} rows{q ? ` matching “${q}”` : ""} · page {page} of {pages}</span>
          <span className="flex gap-1">
            {page > 1 ? <Link href={href({ p: page - 1 })} className="rounded bg-slate-100 px-2 py-0.5">← Prev</Link> : null}
            {page < pages ? <Link href={href({ p: page + 1 })} className="rounded bg-slate-100 px-2 py-0.5">Next →</Link> : null}
          </span>
        </div>
      </Card>

      <Card>
        <CardHeader title="Audit log" subtitle="Every change made through the app or by the copilot (after confirmation)." right={<Pill>{audit.length} latest</Pill>} />
        <div className="max-h-[360px] overflow-y-auto">
          <table className="w-full border-collapse">
            <thead><tr><Th>When (UTC)</Th><Th>Actor</Th><Th>Entity</Th><Th>Action</Th><Th>Summary</Th></tr></thead>
            <tbody>
              {audit.length === 0 ? <tr><Td className="text-ink-2">No changes yet.</Td></tr> : null}
              {audit.map((a) => (
                <tr key={a.id}>
                  <Td className="whitespace-nowrap tabular">{a.at.slice(0, 19).replace("T", " ")}</Td>
                  <Td><Pill tone={a.actor === "copilot" ? "violet" : a.actor === "user" ? "blue" : "slate"}>{a.actor}</Pill></Td>
                  <Td>{a.entity}</Td><Td>{a.action}</Td><Td className="text-[12px]">{a.summary}</Td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  );
}
