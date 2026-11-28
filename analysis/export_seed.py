"""Export the original RISA attendee workbook to compact JSON seed files.

The workbook is the single source of truth. Every sheet is exported row-for-row,
INCLUDING the duplicate import-retry rows, so that deduplication happens in the
database views (where it is auditable) rather than silently during import.

Usage:  python -I analysis/export_seed.py
Output: web/db/seed/<table>.json  ->  {"columns": [...], "rows": [[...], ...]}
"""
from __future__ import annotations

import json
import math
import sys
from pathlib import Path

import pandas as pd

ROOT = Path(__file__).resolve().parents[1]
WORKBOOK = ROOT / "Datasets" / "Attendee Dataset.xlsx"
OUT = ROOT / "web" / "db" / "seed"

# sheet name -> table name (matches the field-guide file names)
SHEETS = {
    "Event": "src_event",
    "Targets": "src_targets",
    "Campaigns": "src_campaigns",
    "Daily Marketing": "src_campaign_daily",
    "People": "src_people",
    "Interest and Engagement": "src_lead_interactions",
    "Registrations": "src_registrations",
    "Registration History": "src_registration_history",
    "Check-ins": "src_checkins",
}

DATE_ONLY = {"history_start", "history_end", "activity_date"}


def to_json_value(col: str, v):
    if v is None or (isinstance(v, float) and math.isnan(v)):
        return None
    if isinstance(v, pd.Timestamp):
        if pd.isna(v):
            return None
        # Source timestamps are IST wall-clock times; keep them as naive ISO text.
        return v.strftime("%Y-%m-%d") if col in DATE_ONLY else v.strftime("%Y-%m-%dT%H:%M:%S")
    if hasattr(v, "item"):  # numpy scalar
        v = v.item()
    if isinstance(v, float) and v.is_integer():
        return int(v)
    return v


def main() -> int:
    OUT.mkdir(parents=True, exist_ok=True)
    book = pd.read_excel(WORKBOOK, sheet_name=None)
    for sheet, table in SHEETS.items():
        df = book[sheet]
        cols = [str(c) for c in df.columns]
        rows = [[to_json_value(c, v) for c, v in zip(cols, rec)] for rec in df.itertuples(index=False)]
        (OUT / f"{table}.json").write_text(
            json.dumps({"columns": cols, "rows": rows}, ensure_ascii=False, separators=(",", ":")),
            encoding="utf-8",
        )
        print(f"{table:28s} {len(rows):6d} rows  {len(cols)} cols")
    return 0


if __name__ == "__main__":
    sys.exit(main())
