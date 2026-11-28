"""CampusFest Hyderabad 2027 — attendee growth model (base case & stretch).

Every input is tagged:
  FACT-2025  computed from the provided CampusFest 2025 dataset (deduplicated, see web/db/migrations/002_metrics.sql)
  SOURCE     public source (URL in SOURCES)
  ASSUME     our planning assumption — the thing to test first

Model shape (per channel):
    registrants = driver x productivity                 (primary channels)
    referrals   = k x primary registrants               (network effect)
    organic     = o x (primary + referral) registrants  (search demand follows buzz)
    visitors    = registrants x channel show rate (FACT-2025) + show-up engine uplift
    total       = registered visitors / (1 - walk-in share)

Usage:  python -I analysis/growth_model.py      -> prints tables, writes analysis/out/growth_model.json
"""
from __future__ import annotations

import json
from copy import deepcopy
from pathlib import Path

import pandas as pd

ROOT = Path(__file__).resolve().parents[1]
WB = ROOT / "Datasets" / "Attendee Dataset.xlsx"
OUT = ROOT / "analysis" / "out"

SOURCES = {
    "aishe_districts": "AISHE 2021-22: Hyderabad district 491 colleges (#3 in India), Rangareddi 349 (#6) — https://www.siasat.com/no-of-colleges-in-each-district-in-india-know-where-hyderabad-stands-2965076",
    "aishe_ger": "AISHE 2021-22: Telangana higher-education GER 40% vs 28.4% national — https://telanganatoday.com/telangana-sees-more-women-in-higher-education",
    "aishe_avg_enrolment": "AISHE 2021-22: average enrolment per college in India = 709 — https://factly.in/data-aishe-report-reveals-that-female-faculty-more-clustered-in-lower-ranks-while-men-dominate-top-posts-of-higher-education/",
    "eng_seats": "Telangana 2025-26: ~1,07,218 B.Tech seats in 171 engineering colleges — https://www.deccanchronicle.com/southern-states/telangana/over-1-l-engineering-seats-available-for-2025-26-technical-education-department-1889849",
    "eng_cluster": "61% of Telangana engineering colleges are in Medchal-Malkajgiri (45), Ranga Reddy (41), Hyderabad (21) — https://telanganatoday.com/61-pc-of-engineering-colleges-concentrated-only-in-these-three-telangana-districts",
    "metro": "Hyderabad Metro: 69.2 km, 57 stations, ~4.44 lakh avg daily riders FY2024-25 — https://en.wikipedia.org/wiki/Hyderabad_Metro",
    "fest_benchmark": "IIT Hyderabad Elan & nVision 2023 footfall ~10,000+ — https://youthincmag.com/curtain-falls-down-at-elan-and-%ce%b7vision-2023-a-quick-glimpse/amp",
    "noshow_benchmark": "Median no-show for free events ~28% (paid ~17%) — https://pheedloop.com/blog/event-data-lab-report-5",
}


# ----------------------------------------------------------------------------- facts from the 2025 data
def facts_2025() -> dict:
    x = pd.read_excel(WB, sheet_name=None)
    dm = x["Daily Marketing"].drop_duplicates("activity_id")
    ppl = x["People"].drop_duplicates("person_id")
    reg = x["Registrations"].drop_duplicates("registration_id")
    rh = x["Registration History"].drop_duplicates("history_id")
    ci = x["Check-ins"].drop_duplicates("event_id")
    ext = set(ppl.loc[ppl.person_type == "external", "person_id"])
    vis = ci[(ci.result == "admitted") & (ci.verification == "verified") & ci.person_id.isin(ext)]
    vis_ids = set(vis.person_id)
    r = reg[reg.person_id.isin(ext)].copy()
    r["came"] = r.person_id.isin(vis_ids)
    st = rh.sort_values("effective_at").groupby("registration_id").tail(1).set_index("registration_id").status
    r["status"] = r.registration_id.map(st)

    ch = {}
    for cid, g in r.groupby("campaign_id"):
        spend = int(dm.loc[dm.campaign_id == cid, "marketing_spend_inr"].sum())
        ch[cid] = {
            "registrants": len(g),
            "visitors": int(g.came.sum()),
            "show_rate": round(g.came.mean(), 4),          # registrant -> verified visitor
            "spend": spend,
            "cost_per_registrant": round(spend / len(g), 1),
            "cost_per_visitor": round(spend / max(1, g.came.sum()), 1),
        }
    walk_ins = int(vis[vis.registration_id.isna()].person_id.nunique())
    visitors = int(vis.person_id.nunique())
    days = vis.assign(d=vis.occurred_at.dt.date).groupby("person_id").d.nunique()
    day_uniques = vis.assign(d=vis.occurred_at.dt.date).drop_duplicates(["person_id", "d"]).groupby("d").size()
    # 2025 registration pacing curve by campaign week (campaign start 20 Jan, event 12 Apr = 12 weeks)
    wk = ((r.registered_at - pd.Timestamp("2025-01-20")).dt.days // 7) + 1
    pace = (r.groupby(wk).size().cumsum() / len(r)).round(3).to_dict()
    primary = sum(ch[c]["registrants"] for c in ch if c not in ("C05", "C06"))
    return {
        "visitors": visitors,
        "registrants": len(r),
        "identified_people": len(ext),
        "spend": int(dm.marketing_spend_inr.sum()),
        "walk_ins": walk_ins,
        "walk_in_share": round(walk_ins / visitors, 4),
        "two_day_share": round(float((days >= 2).mean()), 4),
        "day1_share_of_day_uniques": round(float(day_uniques.iloc[0] / day_uniques.sum()), 4),
        "lost_waitlist_or_pending": int(r.status.isin(["waitlisted", "interested"]).sum()),
        "cancelled": int((r.status == "cancelled").sum()),
        "confirmed_show_rate": round(float(r[r.status == "confirmed"].came.mean()), 4),
        "lead_to_registrant": round(len(r) / len(ext), 4),
        "referral_k": round(ch["C05"]["registrants"] / primary, 4),
        "organic_o": round(ch["C06"]["registrants"] / (primary + ch["C05"]["registrants"]), 4),
        "peak_hour_admissions": int(vis.groupby(vis.occurred_at.dt.floor("h")).size().max()),
        "pace_curve": {int(k): v for k, v in pace.items()},
        "channels": ch,
    }


# ----------------------------------------------------------------------------- 2027 plan assumptions
def scenarios(f: dict) -> dict:
    c = f["channels"]
    peer_show = (c["C01"]["visitors"] + c["C04"]["visitors"]) / (c["C01"]["registrants"] + c["C04"]["registrants"])
    base = {
        "label": "Base case",
        "budget_cap": 300_000,
        # I1 Campus Captains = College Partnerships + Ambassadors run as one programme
        "captains": {"colleges": 30, "students_per_college": 2500, "penetration": 0.024,
                     "show_rate": round(peer_show, 4),
                     "cost_per_college": 1500, "captains_per_college": 2, "cost_per_captain": 1000,
                     "incentive_per_visitor": 20},
        # I3 Compete-to-Come = inter-college competitions run through clubs/communities (C07 evolved)
        "compete": {"competitions": 25, "registrants_per_competition": 20,
                    "show_rate": c["C07"]["show_rate"], "cost_per_registrant": 75},
        # I5 Intent-gated paid retargeting (C02 evolved): capped spend, retarget identified-but-unregistered
        "paid": {"spend": 40_000, "cost_per_registrant": 120, "show_rate": 0.60},
        # Creators: deprioritised -> pay-per-verified-attendee pilot only
        "creators": {"spend": 10_000, "cost_per_registrant": c["C03"]["cost_per_registrant"],
                     "show_rate": c["C03"]["show_rate"]},
        # I2 Squad Pass (C05 evolved): referral coefficient on primary registrants
        "referral": {"k": 0.18, "show_rate": c["C05"]["show_rate"], "cost_per_registrant": 55},
        # Organic search: always-on, follows total buzz
        "organic": {"o": 0.08, "show_rate": c["C06"]["show_rate"], "spend": 15_000},
        # I4 Show-Up Engine: no waitlist dead-ends (capacity buffer + auto-release), WhatsApp confirm-or-release, cluster shuttles.
        # FACT-2025: 117 registrants (4.2%) were stuck waitlisted/unconfirmed and none attended -> 4 pts is recoverable by ops alone.
        "showup": {"uplift_pts": 0.04, "spend": 20_000},
        "walk_in_share": f["walk_in_share"],
        "lead_to_registrant": 0.78,
        "venue_capacity_per_day": 5000,
        "scan_lanes": 8, "scans_per_lane_per_hour": 250,
    }
    stretch = deepcopy(base)
    stretch.update({"label": "Stretch", "budget_cap": 490_000})
    stretch["captains"].update({"colleges": 50, "penetration": 0.030})
    stretch["compete"].update({"competitions": 40, "registrants_per_competition": 25})
    stretch["referral"].update({"k": 0.25})
    stretch["organic"].update({"o": 0.10})
    stretch["showup"].update({"uplift_pts": 0.07, "spend": 35_000})
    stretch["compete"].update({"cost_per_registrant": 70})
    return {"base": base, "stretch": stretch}


def run(s: dict, f: dict) -> dict:
    rows = []
    cap = s["captains"]
    cap_regs = cap["colleges"] * cap["students_per_college"] * cap["penetration"]
    cap_vis = cap_regs * cap["show_rate"]
    cap_cost = (cap["colleges"] * cap["cost_per_college"]
                + cap["colleges"] * cap["captains_per_college"] * cap["cost_per_captain"]
                + cap_vis * cap["incentive_per_visitor"])
    rows.append(("I1 Campus Captains (colleges + ambassadors)", cap_regs, cap["show_rate"], cap_cost))

    cm = s["compete"]
    cm_regs = cm["competitions"] * cm["registrants_per_competition"]
    rows.append(("I3 Compete-to-Come (clubs & competitions)", cm_regs, cm["show_rate"], cm_regs * cm["cost_per_registrant"]))

    p = s["paid"]
    rows.append(("I5 Intent-gated paid retargeting", p["spend"] / p["cost_per_registrant"], p["show_rate"], p["spend"]))

    cr = s["creators"]
    rows.append(("Creators — pay-per-attendee pilot", cr["spend"] / cr["cost_per_registrant"], cr["show_rate"], cr["spend"]))

    primary = sum(r[1] for r in rows)
    rf = s["referral"]
    ref_regs = rf["k"] * primary
    rows.append(("I2 Squad Pass referrals", ref_regs, rf["show_rate"], ref_regs * rf["cost_per_registrant"]))

    og = s["organic"]
    org_regs = og["o"] * (primary + ref_regs)
    rows.append(("Organic search (always-on)", org_regs, og["show_rate"], og["spend"]))

    regs = sum(r[1] for r in rows)
    reg_visitors = sum(r[1] * r[2] for r in rows)
    showup_extra = regs * s["showup"]["uplift_pts"]
    rows.append(("I4 Show-Up Engine (conversion uplift)", 0, 0, s["showup"]["spend"]))
    registered_visitors = reg_visitors + showup_extra
    visitors = registered_visitors / (1 - s["walk_in_share"])
    walk_ins = visitors - registered_visitors
    spend = sum(r[3] for r in rows)

    two_day = f["two_day_share"]
    person_days = visitors * (1 + two_day)
    day1 = person_days * f["day1_share_of_day_uniques"]
    peak_hour = f["peak_hour_admissions"] * visitors / f["visitors"]
    gate_capacity = s["scan_lanes"] * s["scans_per_lane_per_hour"]

    table = [{"channel": n, "registrants": round(r), "show_rate": round(sr, 3),
              "visitors": round(r * sr), "spend": round(c)} for n, r, sr, c in rows]
    table[-1]["visitors"] = round(showup_extra)
    return {
        "label": s["label"],
        "identified_people": round(regs / s["lead_to_registrant"]),
        "registrants": round(regs),
        "registered_visitors": round(registered_visitors),
        "walk_ins": round(walk_ins),
        "visitors": round(visitors),
        "spend": round(spend),
        "budget_cap": s["budget_cap"],
        "cost_per_visitor": round(spend / visitors, 1),
        "registrant_to_visitor": round(registered_visitors / regs, 3),
        "capacity": {"day1_uniques": round(day1), "venue_capacity_per_day": s["venue_capacity_per_day"],
                     "peak_hour_admissions": round(peak_hour), "gate_capacity_per_hour": gate_capacity,
                     "max_unique_visitors_at_capacity": round(2 * s["venue_capacity_per_day"] / (1 + two_day))},
        "reach_students_on_partner_campuses": s["captains"]["colleges"] * s["captains"]["students_per_college"],
        "channels": table,
    }


def sensitivity(sc: dict, f: dict) -> list[dict]:
    """One-at-a-time +/-20% swings on base-case drivers -> visitors."""
    base_v = run(sc["base"], f)["visitors"]
    out = []
    knobs = [("Partner-college penetration", ("captains", "penetration")),
             ("Number of partner colleges", ("captains", "colleges")),
             ("Peer-channel show rate", ("captains", "show_rate")),
             ("Referral coefficient k", ("referral", "k")),
             ("Competitions run", ("compete", "competitions")),
             ("Paid cost per registrant", ("paid", "cost_per_registrant"))]
    for label, (grp, key) in knobs:
        vals = []
        for m in (0.8, 1.2):
            s = deepcopy(sc["base"])
            s[grp][key] = s[grp][key] * m
            if key == "show_rate":
                s[grp][key] = min(s[grp][key], 0.98)
            vals.append(run(s, f)["visitors"])
        out.append({"driver": label, "minus20": vals[0], "plus20": vals[1], "swing": abs(vals[1] - vals[0])})
    out.sort(key=lambda d: -d["swing"])
    return [{"base_visitors": base_v}] + out


# Confidence = how directly the 2025 data supports the mechanism (High 0.9 / Med 0.6 / Low 0.4)
CONFIDENCE = {
    "I1": (0.9, "High: 2025 Ambassadors + College Partnerships delivered 775 visitors at ~INR 94/visitor, 80% show"),
    "I2": (0.8, "High: 2025 Referrals were the cheapest channel (INR 69/visitor, 79% show); depends on I1 volume"),
    "I3": (0.6, "Medium: 2025 Community Groups INR 97/visitor, 82.5% show; competitions as the hook are new"),
    "I4": (0.6, "Medium: the 4.2% lost to waitlist/pending is fact; reminder uplift is an assumption to A/B test"),
    "I5": (0.4, "Low: 2025 Paid Social INR 274/visitor, 50% show; retargeting improvement is unproven"),
}


def prioritise(result: dict) -> list[dict]:
    """Confidence-weighted cost per incremental visitor (lower = better), then dependency order."""
    out = []
    for row in result["channels"]:
        key = row["channel"][:2]
        if key not in CONFIDENCE:
            continue
        conf, why = CONFIDENCE[key]
        cw = row["spend"] / max(1, row["visitors"] * conf)
        out.append({"id": key, "initiative": row["channel"], "visitors": row["visitors"], "spend": row["spend"],
                    "cpv": round(row["spend"] / max(1, row["visitors"])), "confidence": conf,
                    "cw_cpv": round(cw), "evidence": why})
    return sorted(out, key=lambda d: d["id"])


def tam() -> dict:
    colleges = 491 + 349                         # SOURCE aishe_districts (Hyderabad + Rangareddi only; Medchal excluded -> conservative)
    students = colleges * 709                    # SOURCE aishe_avg_enrolment (national average; Telangana's is rising)
    eng_seats_per_year = 107_218                 # SOURCE eng_seats
    eng_share_hyd = (45 + 41 + 21) / 171         # SOURCE eng_cluster (107 of 171 colleges)
    eng_students_hyd = eng_seats_per_year * eng_share_hyd * 4
    return {"colleges_hyd_rangareddi": colleges, "students_estimate": colleges * 709,
            "engineering_colleges_3_districts": 45 + 41 + 21,
            "engineering_students_3_districts_estimate": round(eng_students_hyd),
            "avg_students_per_engineering_college": round(eng_seats_per_year / 171 * 4)}


def main():
    f = facts_2025()
    sc = scenarios(f)
    res = {k: run(v, f) for k, v in sc.items()}
    sens = sensitivity(sc, f)
    prio = {k: prioritise(v) for k, v in res.items()}
    t = tam()
    OUT.mkdir(parents=True, exist_ok=True)
    (OUT / "growth_model.json").write_text(json.dumps(
        {"facts_2025": f, "tam": t, "scenarios_input": sc, "results": res, "sensitivity": sens, "prioritisation": prio, "sources": SOURCES},
        indent=1, default=str), encoding="utf-8")

    print("== FACTS 2025 ==")
    print({k: v for k, v in f.items() if k not in ("channels", "pace_curve")})
    print(pd.DataFrame(f["channels"]).T.to_string())
    print("pace curve", f["pace_curve"])
    print("\n== MARKET (sourced) ==", t)
    for k, r in res.items():
        print(f"\n== {r['label']} ==  visitors {r['visitors']}  registrants {r['registrants']}  identified {r['identified_people']}"
              f"  spend {r['spend']} / cap {r['budget_cap']}  CPV {r['cost_per_visitor']}  reg->visit {r['registrant_to_visitor']}")
        print(pd.DataFrame(r["channels"]).to_string(index=False))
        print("capacity", r["capacity"], "| students reached on partner campuses", r["reach_students_on_partner_campuses"])
    for k in prio:
        print(f"\n== PRIORITISATION ({k}) — confidence-weighted cost per incremental visitor ==")
        print(pd.DataFrame(prio[k]).drop(columns=["evidence"]).to_string(index=False))
    print("\n== SENSITIVITY (base, +/-20%) ==")
    print(pd.DataFrame(sens[1:]).to_string(index=False))


if __name__ == "__main__":
    main()
