"""Independent reference implementation of the Growth Center metrics (pandas).

Written separately from the SQL in web/db/migrations/002_metrics.sql so the two
can be cross-checked: web/tests/metrics.test.ts asserts SQL == this output for
several snapshot dates, including dates that straddle the target revision,
the event days, and the post-event vendor credits.

Usage:  python -I analysis/reference_metrics.py
Output: web/tests/expected_metrics.json
"""
from __future__ import annotations

import json
from pathlib import Path

import pandas as pd

ROOT = Path(__file__).resolve().parents[1]
WB = ROOT / "Datasets" / "Attendee Dataset.xlsx"
OUT = ROOT / "web" / "tests" / "expected_metrics.json"

DATES = ["2025-01-31", "2025-02-28", "2025-03-14", "2025-03-15", "2025-03-31",
         "2025-04-11", "2025-04-12", "2025-04-13", "2025-04-17", "2025-04-20"]


def load():
    x = pd.read_excel(WB, sheet_name=None)
    return {
        "targets": x["Targets"],
        "daily": x["Daily Marketing"].drop_duplicates("activity_id", keep="first"),
        "people": x["People"].drop_duplicates("person_id", keep="first"),
        "li": x["Interest and Engagement"].drop_duplicates("interaction_id", keep="first"),
        "reg": x["Registrations"].drop_duplicates("registration_id", keep="first"),
        "rh": x["Registration History"].drop_duplicates("history_id", keep="first"),
        "ci": x["Check-ins"].drop_duplicates("event_id", keep="first"),
    }


def snapshot(d: dict, date: str) -> dict:
    day = pd.Timestamp(date)
    cutoff = day + pd.Timedelta(days=1)  # end of selected IST day (exclusive)

    t = d["targets"][d["targets"].effective_at < cutoff].sort_values("effective_at").iloc[-1]

    daily = d["daily"][d["daily"].activity_date <= day]
    people = d["people"]
    ext_ids = set(people.loc[people.person_type == "external", "person_id"])
    ext_known = people[(people.person_type == "external") & (people.first_seen_at < cutoff)]

    li = d["li"][(d["li"].occurred_at < cutoff) & d["li"].person_id.isin(ext_ids)]

    reg = d["reg"][(d["reg"].registered_at < cutoff) & d["reg"].person_id.isin(ext_ids)].copy()
    rh = d["rh"][d["rh"].effective_at < cutoff].sort_values(["effective_at", "history_id"])
    latest = rh.groupby("registration_id").tail(1).set_index("registration_id").status
    reg["status"] = reg.registration_id.map(latest).fillna("interested")

    ci = d["ci"]
    adm = ci[(ci.result == "admitted") & (ci.verification == "verified")
             & (ci.occurred_at < cutoff) & ci.person_id.isin(ext_ids)]
    first_adm = adm.sort_values(["occurred_at", "event_id"]).groupby("person_id").head(1)
    days = adm.assign(day=adm.occurred_at.dt.date).groupby("person_id").day.nunique()
    manual_only = adm.assign(m=adm.source.eq("manual")).groupby("person_id").m.all()

    def persons(df, types):
        return df[df.event_type.isin(types)].person_id.nunique()

    totals = {
        "spend_inr": int(daily.marketing_spend_inr.sum()),
        "impressions": int(daily.impressions.sum()),
        "clicks": int(daily.clicks.sum()),
        "landing_page_sessions": int(daily.landing_page_sessions.sum()),
        "identified_people": int(len(ext_known)),
        "high_intent_people": int(persons(li, ["brochure_download", "event_question_submitted"])),
        "registrants": int(reg.person_id.nunique()),
        "confirmed": int(reg[reg.status == "confirmed"].person_id.nunique()),
        "cancelled": int(reg[reg.status == "cancelled"].person_id.nunique()),
        "waitlisted": int(reg[reg.status == "waitlisted"].person_id.nunique()),
        "interested_only": int(reg[reg.status == "interested"].person_id.nunique()),
        "visitors": int(first_adm.person_id.nunique()),
        "walk_in_visitors": int(first_adm.registration_id.isna().sum()),
        "two_day_visitors": int((days >= 2).sum()),
        "manual_only_visitors": int(manual_only.sum()),
    }

    camps = {}
    for cid in sorted(d["daily"].campaign_id.unique()):
        r = reg[reg.campaign_id == cid]
        camps[cid] = {
            "spend_inr": int(daily[daily.campaign_id == cid].marketing_spend_inr.sum()),
            "clicks": int(daily[daily.campaign_id == cid].clicks.sum()),
            "identified_people": int((ext_known.first_campaign_id == cid).sum()),
            "high_intent_people": int(persons(li[li.campaign_id == cid], ["brochure_download", "event_question_submitted"])),
            "opted_out": int(persons(li[li.campaign_id == cid], ["opted_out"])),
            "registrants": int(r.person_id.nunique()),
            "confirmed": int(r[r.status == "confirmed"].person_id.nunique()),
            "visitors": int((first_adm.campaign_id == cid).sum()),
        }
    camps["UNATTRIBUTED"] = {
        "identified_people": int(ext_known.first_campaign_id.isna().sum()),
        "visitors": int(first_adm.campaign_id.isna().sum()),
    }

    return {
        "target_version": t.target_version,
        "visitor_goal": int(t.unique_external_visitors_goal),
        "budget": int(t.marketing_budget_inr),
        "totals": totals,
        "campaigns": camps,
    }


def main():
    d = load()
    out = {date: snapshot(d, date) for date in DATES}
    OUT.parent.mkdir(parents=True, exist_ok=True)
    OUT.write_text(json.dumps(out, indent=1), encoding="utf-8")
    final = out["2025-04-20"]["totals"]
    print("as of 2025-04-20:", json.dumps(final))


if __name__ == "__main__":
    main()
