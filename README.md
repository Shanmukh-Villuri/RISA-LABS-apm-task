# CampusFest Growth Center — RISA Growth APM assignment (Challenge A: Attendee Growth)

**Author:** Villuri Venkata Lakshman Shanmukh (IIT Kharagpur)
**Live product:** https://campusfest-growth-center-gules-gamma.vercel.app
**Strategy (3 slides):** [`Growth_Strategy_Shanmukh_Villuri.pdf`](Growth_Strategy_Shanmukh_Villuri.pdf) (source: `slides/slides.html`)
**City:** Hyderabad. **Targets:** 2,978 verified visitors in the base case on ₹3L; 6,451 in the stretch case (2025 baseline: 2,050).

## What's in the repo
| Path | What it is |
|---|---|
| `Datasets/` | Original attendee + sponsor workbooks (unchanged; the attendee pack is what the app loads) |
| `analysis/growth_model.py` | Funnel model: sourced market facts, 2025 channel facts, base and stretch scenarios, sensitivity, prioritisation scores → `analysis/out/growth_model.json` |
| `analysis/backtest_rules.py` | Week-by-week backtest of the scale / fix / stop rules on 2025 data, with the counterfactual redeployment |
| `analysis/reference_metrics.py` | Independent pandas implementation of every metric (used to test the SQL) |
| `web/` | Next.js 16 app: dashboard, campaign/task management, data editor, AI copilot |
| `web/db/migrations/*.sql` | Schema + **the single definition of every metric** (as-of SQL functions) |
| `docs/copilot-eval*.md` | Copilot evaluation transcripts |

## Data handling (facts)
- **Dedup:** import-retry rows with the same ID count once (in `v_*` views, auditable).
- **External only:** only `person_type = 'external'` counts toward goals. Internal, staff and test people are excluded (60 people, 40 admissions).
- **Visits:** a visitor = distinct external person with `admitted` + `verified`. Denied, pending and unverified attempts don't count; repeat admissions count once.
- **As-of date:** a date means the end of that IST day. Histories use the latest version as of that date, and later outcomes never leak into earlier snapshots (tested).
- **Attribution:** the campaign recorded on the registration / check-in. Walk-ins are unattributed, and attribution is not causal.
- **Spend:** net ledger including vendor credits (₹2,76,500 as of 13 Apr → ₹2,74,000 as of 20 Apr).
- **Headline result (20 Apr 2025):** 3,625 identified people; 2,800 registrants; 2,500 confirmed; **2,050 verified visitors vs the 2,200 revised goal**; ₹2.74L of the ₹3L budget spent.

## Key findings → strategy
1. **Peer channels win.** Referrals, Organic, College Partnerships and Ambassadors cost ₹69–108 per visitor with 75–86% of registrants attending. Paid Social cost ₹274 and Creators ₹337, with a 50% show rate.
2. **Cost per registrant misleads; intent quality leads.** Paid Social's cost per registrant looked average, but only 22–25% of its leads were high-intent (brochure download or question), against 60–84% on peer channels. This was visible by week 4.
3. **Nurture emails showed no lift.** Registrants who received them attended at 69.0% vs 68.7% without, so we reject email blasts.
4. **117 registrants were stuck waitlisted or unconfirmed at the gate, and none attended.** That is an operations fix (Show-Up Engine).
5. **Show rate is a channel effect, not a person effect.** Within a channel, intent barely changes attendance (57% vs 62%), so we reallocate budget between channels rather than build per-person scoring.

**Rules backtest:**
- Paid Social would have been stopped from 23 Feb and Creators from 2 Mar, with zero false stops.
- Redeploying the ₹89K spent after those dates gives **+410 to +760 net visitors**.

## Assumptions (labelled in the app as Assumption / Plan)
- **Base case:**
  - 30 partner colleges × 2,500 students × 2.4% registration penetration.
  - Referral coefficient 0.18 and organic share 0.08.
  - Show-Up Engine adds +4 percentage points to the show rate (4.2% of registrants were lost at the gate in 2025).
  - Walk-ins at 6.1% of visitors (the 2025 fact).
- **Stretch case:** 50 colleges at 3%, referral coefficient 0.25, +7 points from the Show-Up Engine, and ₹4.9L of budget released only if the week-6 gates are met.
- **Projections and simulator:** pre-event projections assume a 75% show rate of confirmed registrants. Per-campaign budget allocations are simulated plan values. The reallocation simulator assumes added spend costs 30% more per visitor (diminishing returns).
- **Sources:** AISHE 2021-22 (district college counts, 709 average enrolment, Telangana GER 40%), Telangana engineering seats 2025-26, Hyderabad Metro, IIT Hyderabad Elan footfall, and the PheedLoop no-show benchmark. URLs are in `analysis/growth_model.py` (`SOURCES`).

## Prioritisation framework
- **Confidence-weighted cost per incremental visitor** = budget ÷ (expected visitors × confidence), then ordered by dependency.
- Confidence reflects how directly the 2025 data supports each bet's mechanism.
- The full table is on slide 2 and on the app's Strategy bets page, where it recalculates when edited.

## Product
- **Measure:** funnel against the target version in force, for any as-of date; pace against the plan curve; run-rate projections; budget.
- **Diagnose:**
  - campaign scorecard with rule verdicts and their reasons
  - bottlenecks against the portfolio
  - what changed over the last 7/14/28 days
  - a weekly verdict history per campaign
- **Decide:** rule-based reallocation recommendations; an interactive simulator with small-sample warnings; a weekly verdict timeline.
- **Execute:** tasks (owners, deadlines, status, overdue relative to the as-of date), initiatives, campaign status and allocation, and editable assumptions and thresholds.
- **Data editing:** a **Data editor** for the source tables (edit, add, delete; import duplicates are kept identical). Every write is in the audit log, and "Reset to original data" restores the workbook.
- **AI Growth Copilot:**
  - Gemini function-calling agent with 15 tools over the *same* metric functions as the dashboard. Tools include read-only SQL under a restricted Postgres role and an exact calculator.
  - Grounding verifier: every figure in an answer must match tool output. Otherwise the model self-corrects (up to 2 rounds) or the answer shows a warning.
  - Fact / Assumption / Inference labels.
  - Explicit "the data can't answer this", with a proxy and its numbers.
  - Proposes tasks or changes; nothing is written until a person clicks **Confirm**.
  - Persisted threads and follow-up questions.
  - Model fallback chain with timeouts and a circuit breaker for free-tier limits.

## Testing
- `cd web && npm test` runs 39 tests:
  - SQL metrics equal an independent pandas implementation on 10 dates (including the target revision, both event days and the post-event credits)
  - campaign rows reconcile to totals
  - changed data flows through, with no leaks into earlier dates, and reset restores the original
  - the TypeScript rule engine equals the Python backtest for every week
  - the simulator, calculator, SQL guard and grounding verifier
- `npx tsx scripts/eval-copilot.ts` runs 22 real copilot questions (facts, calculations, diagnosis, recommendations, data limits, execution, follow-ups, changed data). The last full run passed 20/22. Both failures were fixed and re-passed: one model behaviour fix, one free-tier rate limit. See `docs/`.
- `node scripts/ui-check.mjs` is an end-to-end browser test: ask → proposed task → Confirm → task visible.

## Setup
```bash
cd web && npm install
# offline: leave DATABASE_URL empty -> embedded Postgres (PGlite) in ../.local-db
PGLITE_DIR=../.local-db npx tsx db/setup.ts      # migrate + seed original data
echo "GEMINI_API_KEY=..." > .env.local
npm run dev
# production: DATABASE_URL = Supabase session pooler URI; npx tsx db/setup.ts; deploy web/ to Vercel (region syd1 next to the DB)
```

## Tools used
Next.js 16, React 19, Tailwind 4, Recharts, Postgres (Supabase, free plan), PGlite (tests and offline dev), Google Gemini API (free tier, `@google/genai`), Vercel (Hobby), Python/pandas (analysis), Vitest, Playwright-core.

## Known limitations
- The free Gemini tier is sometimes overloaded or rate-limited. The fallback chain mitigates this, but a rare answer may take about 30 s or ask you to retry.
- The app has no authentication, so reviewers can edit freely; use Reset to restore the original data.
- The pace curve is derived from the 2025 registrations, so it is partly circular on the 2025 replay.
- Per-campaign allocations are simulated, and the simulator is a planning aid, not a causal estimate.
- The data has no college, demographic or revenue fields; the copilot says so.
