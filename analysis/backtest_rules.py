"""Backtest the scale / fix / stop rules on CampusFest 2025.

Question: had these leading-indicator rules been running weekly in 2025, when
would they have flagged each channel, would they have produced false alarms on
good channels, and how much spend could have been redeployed?

The same thresholds are seeded into the app (web/db/app_seed.sql -> assumptions)
and evaluated by web/src/lib/rules.ts, so the dashboard reproduces this table
for any as-of date.

Usage:  python -I analysis/backtest_rules.py
"""
from __future__ import annotations

import pandas as pd

from pathlib import Path

WB = Path(__file__).resolve().parents[1] / "Datasets" / "Attendee Dataset.xlsx"

RULES = {
    "min_sample_registrants": 100,   # no verdict before this many registrants (referrals ramp late)
    "min_high_intent_share": 0.35,   # share of identified people who downloaded the brochure / asked a question
    "scale_high_intent_share": 0.55,
    "max_cost_per_high_intent": 300, # INR spend per high-intent person
    "scale_cost_per_high_intent": 150,
    "max_optout_rate": 0.06,
    "max_drop_rate": 0.10,           # cancelled + waitlisted share of registrants
}
WEEKS = pd.date_range("2025-01-26", "2025-04-06", freq="7D")  # Sundays = weekly review


def verdict(t: pd.Series) -> str:
    if t.regs < RULES["min_sample_registrants"]:
        return "LEARNING"
    flags = []
    if t.hi_share < RULES["min_high_intent_share"]:
        flags.append("low intent")
    if t.cphi > RULES["max_cost_per_high_intent"]:
        flags.append("cost/high-intent")
    if t.optout > RULES["max_optout_rate"]:
        flags.append("opt-outs")
    if t.drop_rate > RULES["max_drop_rate"]:
        flags.append("drop-offs")
    if len(flags) >= 2:
        return "STOP: " + ", ".join(flags)
    if flags:
        return "FIX: " + flags[0]
    if t.hi_share >= RULES["scale_high_intent_share"] and t.cphi <= RULES["scale_cost_per_high_intent"]:
        return "SCALE"
    return "WATCH"


def main():
    x = pd.read_excel(WB, sheet_name=None)
    dm = x["Daily Marketing"].drop_duplicates("activity_id")
    ppl = x["People"].drop_duplicates("person_id")
    li = x["Interest and Engagement"].drop_duplicates("interaction_id")
    reg = x["Registrations"].drop_duplicates("registration_id")
    rh = x["Registration History"].drop_duplicates("history_id")
    ci = x["Check-ins"].drop_duplicates("event_id")
    ext = set(ppl.loc[ppl.person_type == "external", "person_id"])
    r = reg[reg.person_id.isin(ext)]

    grid = {}
    for day in WEEKS:
        cut = day + pd.Timedelta(days=1)
        sp = dm[dm.activity_date <= day].groupby("campaign_id").marketing_spend_inr.sum()
        rr = r[r.registered_at < cut].groupby("campaign_id").size()
        pp = ppl[(ppl.person_type == "external") & (ppl.first_seen_at < cut)].groupby("first_campaign_id").size()
        lx = li[(li.occurred_at < cut) & li.person_id.isin(ext)]
        hi = lx[lx.event_type.isin(["brochure_download", "event_question_submitted"])].groupby("campaign_id").person_id.nunique()
        oo = lx[lx.event_type == "opted_out"].groupby("campaign_id").person_id.nunique()
        st = rh[rh.effective_at < cut].sort_values(["effective_at", "history_id"]).groupby("registration_id").tail(1)
        st = st.set_index("registration_id").status
        rx = r[r.registered_at < cut].assign(s=lambda d: d.registration_id.map(st))
        dr = rx[rx.s.isin(["cancelled", "waitlisted"])].groupby("campaign_id").size()
        t = pd.DataFrame({"spend": sp, "regs": rr, "ppl": pp, "hi": hi, "oo": oo, "dr": dr}).fillna(0)
        t["hi_share"] = t.hi / t.ppl.clip(lower=1)
        t["cphi"] = t.spend / t.hi.clip(lower=1)
        t["optout"] = t.oo / t.ppl.clip(lower=1)
        t["drop_rate"] = t.dr / t.regs.clip(lower=1)
        grid[day.strftime("%d %b")] = {cid: verdict(row) for cid, row in t.iterrows()}

    import json
    out = {pd.Timestamp(f"{k} 2025").strftime("%Y-%m-%d"): {c: v.split(":")[0] for c, v in row.items()} for k, row in grid.items()}
    (Path(__file__).resolve().parents[1] / "web" / "tests" / "expected_verdicts.json").write_text(json.dumps(out, indent=1))
    table = pd.DataFrame(grid).fillna("not live")
    names = x["Campaigns"].set_index("campaign_id").campaign_name
    table.index = [f"{i} {names[i]}" for i in table.index]
    pd.set_option("display.width", 300)
    print(table.to_string())

    # Counterfactual: stop each channel from the first week it shows STOP and stays STOP.
    vis = set(ci[(ci.result == "admitted") & (ci.verification == "verified")].person_id) & ext
    rv = r.assign(came=r.person_id.isin(vis))
    peer = ["C01", "C04", "C05", "C06", "C07"]
    peer_cpv = dm[dm.campaign_id.isin(peer)].marketing_spend_inr.sum() / rv[rv.campaign_id.isin(peer)].came.sum()
    saved = lost = 0
    for cid in ["C02", "C03"]:
        row = table.loc[[i for i in table.index if i.startswith(cid)][0]]
        stops = [c for c in row.index if str(row[c]).startswith("STOP")]
        first_persistent = next(c for c in stops if all(str(row[k]).startswith("STOP") for k in row.index[list(row.index).index(c):]))
        d = pd.Timestamp(f"{first_persistent} 2025")
        s = dm[(dm.campaign_id == cid) & (dm.activity_date > d)].marketing_spend_inr.sum()
        v = rv[(rv.campaign_id == cid) & (rv.registered_at >= d + pd.Timedelta(days=1))].came.sum()
        print(f"{cid}: persistent STOP from {first_persistent}; spend after = INR {s:,}; visitors from later registrants = {v}")
        saved += s
        lost += v
    for mult in (1.0, 1.5):
        gain = saved / (peer_cpv * mult)
        print(f"Redeploy INR {saved:,} at {mult:.1f}x peer CPV (INR {peer_cpv * mult:.0f}): +{gain:.0f} visitors, "
              f"net {gain - lost:+.0f} -> {2050 + gain - lost:.0f} total vs 2,050 actual / 2,200 goal")


if __name__ == "__main__":
    main()
