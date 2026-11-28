# CampusFest Growth Center
### RISA Growth APM assignment — Challenge A: Attendee Growth · Hyderabad

**Villuri Venkata Lakshman Shanmukh** · IIT Kharagpur

| Deliverable | Link |
|---|---|
| 3-slide strategy (PDF) | [`Growth_Strategy_Shanmukh_Villuri.pdf`](Growth_Strategy_Shanmukh_Villuri.pdf) · source: [`slides/slides.html`](slides/slides.html) |
| Working product (dashboard + campaign/task management + AI copilot) | **https://campusfest-growth-center-gules-gamma.vercel.app** |
| Code | this repository |
| Copilot evaluation transcript | [`docs/copilot-eval.md`](docs/copilot-eval.md) |

**Target:**
- **2,978 verified external visitors in the base case**, on a ₹3,00,000 budget (₹95 per visitor).
- **6,451 in the stretch case** (₹74 per visitor), with ~7,400 as the venue ceiling.
- The 2025 baseline in the dataset was **2,050 visitors against a 2,200 goal**, at ₹134 per visitor.

---

## Contents
1. [Reviewer quick-test guide](#1-reviewer-quick-test-guide)
2. [What the 2025 data says (facts)](#2-what-the-2025-data-says-facts)
3. [Research & sources](#3-research--sources)
4. [The model: calculations and assumptions](#4-the-model-calculations-and-assumptions)
5. [Prioritisation framework](#5-prioritisation-framework)
6. [Experimentation: leading indicators, thresholds, backtest](#6-experimentation-leading-indicators-thresholds-backtest)
7. [The product](#7-the-product)
8. [The AI Growth Copilot](#8-the-ai-growth-copilot)
9. [Architecture & data model](#9-architecture--data-model)
10. [Testing](#10-testing)
11. [Setup](#11-setup)
12. [Tools, plans, what was reused](#12-tools-plans-what-was-reused)
13. [Known limitations](#13-known-limitations)

---

## 1. Reviewer quick-test guide
Open the live app. Every page has an **"As of end of" date picker**, and presets jump to week 4, before the target revision, the event eve, and the final day.

1. **Overview (Final):**
   - 2,050 verified visitors against the revised goal of 2,200.
   - The goal line steps up on 15 Mar, when the revised plan takes effect.
   - The data-handling panel shows exactly what was excluded or de-duplicated.
2. **Switch to "Week 4" (14 Feb):**
   - Before the event the page shows run-rate *projections*, with their assumptions stated.
   - Visitors are 0, because nothing has happened yet.
3. **Campaigns:**
   - Paid Social and Creator Partners are **STOP**, and hovering shows why.
   - Open a campaign for its weekly verdict history.
4. **Change the data and watch everything update:**
   - Go to **Data → Daily marketing** and edit a row's `marketing_spend_inr`, or add a row: for example, `C05` on `2025-04-01` with spend `50000`.
   - The Campaigns scorecard, verdicts, Decide page and copilot answers all recompute.
   - **Data → Reset source data to original** restores the workbook.
5. **Change a threshold:** on **Assumptions**, raise "FLAG when high-intent share is below" to `0.65`. Verdicts change immediately.
6. **Copilot:** click **Ask Growth Copilot** and try:
   - *"Which campaigns should we scale, fix or stop — and why?"*
   - follow-up: *"For the worst one, how many of its identified people never registered?"*
   - *"Create a task for its owner to switch it to retargeting-only, due a week from now"* → a card appears → **Confirm** → the task appears on **Tasks**, tagged *copilot*, and in the audit log.
   - *"Which college sent us the most visitors?"* → it says the data has no college field and gives the closest proxy with its numbers.
   - *"What were registrations on 1 May 2025?"* → it says that date is outside the data window.
   - Expand **"Evidence: N data look-ups"** on any answer to see the exact tool calls and results. The green line "✓ All N figures verified against tool results" comes from the grounding verifier (§8).

> The copilot uses the **free tier** of Google Gemini. It automatically falls back across models when one is overloaded. A typical answer takes 3–10 s; under load it can take ~30 s or ask you to retry.

![Overview](docs/img/overview.png)

---

## 2. What the 2025 data says (facts)
All numbers below are computed from the provided attendee workbook as of 20 Apr 2025 (end of day, IST), using the rules in §9.

| | Value |
|---|---|
| Identified external people | 3,625 (goal 3,600) |
| Registrants (distinct external people) | 2,800 (goal 3,200) |
| Confirmed (latest status) / cancelled / waitlisted / never confirmed | 2,500 / 183 / 88 / 29 |
| **Verified external visitors** | **2,050** (1,925 registered + 125 walk-ins; goal 2,200) |
| Came both days | 725 (35.4%) |
| Net marketing spend | ₹2,74,000 (₹2,76,500 as of 13 Apr; two vendor credits came after the event) |
| Cost per visitor | ₹134 |

**By channel:**

| Campaign | Spend | Registrants | Visitors | Show rate | ₹/registrant | ₹/visitor |
|---|---:|---:|---:|---:|---:|---:|
| Student Referrals (C05) | ₹19,000 | 350 | 275 | 78.6% | 54 | **69** |
| Organic Search (C06) | ₹14,000 | 250 | 195 | 78.0% | 56 | 72 |
| College Partnerships (C04) | ₹31,000 | 450 | 385 | 85.6% | 69 | 81 |
| Community Groups (C07) | ₹16,000 | 200 | 165 | 82.5% | 80 | 97 |
| Campus Ambassadors (C01) | ₹42,000 | 520 | 390 | 75.0% | 81 | 108 |
| Paid Social (C02) | ₹93,000 | 680 | 340 | 50.0% | 137 | **274** |
| Creator Partners (C03) | ₹59,000 | 350 | 175 | 50.0% | 169 | **337** |

**Five findings drive the strategy:**
1. **Peer channels win on every metric that matters.** Paid Social had the biggest budget but the worst cost per visitor.
2. **Cost per registrant misleads; intent quality leads.**
   - Paid Social's cost per registrant (₹108–124 mid-season) looked average.
   - But only 22–25% of its identified people showed intent (downloaded the brochure or asked a question), against 60–84% on peer channels.
   - That gap was visible by week 4.
3. **Nurture emails showed no lift.** Registrants who got them attended at 69.0%, vs 68.7% for those who didn't. Paid Social leads logged 117 opt-outs.
4. **117 registrants were stuck waitlisted or unconfirmed at the start of the event, and none attended.** This is an operations problem, not a marketing one.
5. **Show rate is a channel effect, not a person effect.** Within a channel, intent barely changes attendance (Paid Social: 57% vs 62%). The lever is reallocating budget between channels, not scoring individuals. This is why we *reject* a per-person no-show model.

---

## 3. Research & sources
| Fact | Value | Source |
|---|---|---|
| Colleges by district (AISHE 2021-22) | Hyderabad 491 (#3 in India), Rangareddi 349 (#6) | [Siasat](https://www.siasat.com/no-of-colleges-in-each-district-in-india-know-where-hyderabad-stands-2965076) |
| Average enrolment per college (AISHE 2021-22) | 709 | [Factly](https://factly.in/data-aishe-report-reveals-that-female-faculty-more-clustered-in-lower-ranks-while-men-dominate-top-posts-of-higher-education/) |
| Telangana higher-education GER | 40% (India 28.4%) | [Telangana Today](https://telanganatoday.com/telangana-sees-more-women-in-higher-education) |
| Telangana B.Tech seats 2025-26 | ~1,07,218 in 171 colleges | [Deccan Chronicle](https://www.deccanchronicle.com/southern-states/telangana/over-1-l-engineering-seats-available-for-2025-26-technical-education-department-1889849) |
| Engineering colleges in Medchal / Rangareddy / Hyderabad | 45 / 41 / 21 (61% of the state) | [Telangana Today](https://telanganatoday.com/61-pc-of-engineering-colleges-concentrated-only-in-these-three-telangana-districts) |
| Hyderabad Metro | 69.2 km, 57 stations, ~4.44 lakh riders/day | [Wikipedia / L&T](https://en.wikipedia.org/wiki/Hyderabad_Metro) |
| Hyderabad fest benchmark | IIT-H Elan & nVision ~10,000+ footfall | [Youth Inc](https://youthincmag.com/curtain-falls-down-at-elan-and-%ce%b7vision-2023-a-quick-glimpse/amp) |
| No-show benchmark | Free events median ~28% no-show | [PheedLoop](https://pheedloop.com/blog/event-data-lab-report-5) |

**Derived (labelled as estimates):**
- Hyderabad + Rangareddi students ≈ 840 colleges × 709 ≈ **5.96 lakh**. Medchal is excluded, so this is conservative.
- Engineering students in the three districts ≈ 1,07,218 seats × 107/171 × 4 years ≈ **2.68 lakh**.
- That gives an average of ≈ **2,500 students per engineering college**.

**Why Hyderabad:**
- **Dense campuses suit our best channel.** Peer channels need many students close together, and Hyderabad has exactly that.
- **High participation:** Telangana's GER is 40%.
- **Lower costs than Mumbai or Bengaluru.**
- **Reachable by metro**, though outer clusters (Ghatkesar, Medchal) need shuttles.
- **A personal head start:** a Telugu-speaking organiser with a Sri Chaitanya / FIITJEE alumni network across these colleges can recruit campus captains fast.

---

## 4. The model: calculations and assumptions
Code: [`analysis/growth_model.py`](analysis/growth_model.py) (`python analysis/growth_model.py` → `analysis/out/growth_model.json`).

```
registrants(primary) = Σ channel drivers            (captains, competitions, paid, creator pilot)
registrants(referral) = k × primary                 (2025 k = 350 / 2,200 = 0.159)
registrants(organic)  = o × (primary + referral)    (2025 o = 250 / 2,550 = 0.098)
registered visitors   = Σ registrants_c × show_rate_c  (+ Show-Up Engine uplift × all registrants)
total visitors        = registered visitors / (1 − walk-in share)   (2025 walk-in share = 125 / 2,050 = 6.1%)
```

| Input | Base | Stretch | Type | Basis |
|---|---:|---:|---|---|
| Partner colleges | 30 | 50 | Assumption | 28% / 47% of the 107 engineering colleges in the 3 districts |
| Students per college | 2,500 | 2,500 | Derived | Seats ÷ colleges × 4 years |
| Registration penetration | 2.4% | 3.0% | Assumption | Tested first (biggest sensitivity) |
| Peer show rate (captains) | 79.9% | 79.9% | **Fact** | 2025 C01 + C04: 775 / 970 |
| Competitions × entrants | 25 × 20 | 40 × 25 | Assumption | 2025 Community Groups: 200 registrants |
| Competition show rate | 82.5% | 82.5% | **Fact** | 2025 C07 |
| Referral coefficient k | 0.18 | 0.25 | Assumption | 2025: 0.159 |
| Referral show rate | 78.6% | 78.6% | **Fact** | 2025 C05 |
| Organic share o | 0.08 | 0.10 | Assumption | 2025: 0.098 |
| Paid retargeting | ₹40K at ₹120/registrant, 60% show | same | Assumption | 2025 broad paid: ₹137, 50% |
| Show-Up Engine uplift | +4 pts | +7 pts | Assumption | 2025: 4.2% of registrants lost at the gate |
| Walk-in share | 6.1% | 6.1% | **Fact** | 2025 |
| Captain cost | ₹1.5K/college + ₹1K/captain + ₹20/visitor | same | Assumption | → ₹74/registrant vs ₹75 in 2025 |
| Venue capacity | 5,000/day | 5,000/day | Assumption | Gives a ceiling of 2 × 5,000 / 1.354 ≈ 7,387 unique |

**Base-case arithmetic:**
- **Primary registrants:**
  - Campus Captains: 30 × 2,500 × 2.4% = **1,800**
  - Competitions: 25 × 20 = **500**
  - Paid retargeting: ₹40,000 / ₹120 = **333**
  - Creator pilot: ₹10,000 / ₹168.6 = **59**
  - Total: **2,693**
- **Referrals** = 0.18 × 2,693 = **485**. **Organic** = 0.08 × (2,693 + 485) = **254**. **All registrants = 3,432.**
- **Registered visitors:**
  - by channel: 1,800 × 0.799 + 500 × 0.825 + 333 × 0.60 + 59 × 0.50 + 485 × 0.786 + 254 × 0.78 = 2,659
  - plus the Show-Up uplift: 0.04 × 3,432 = 137
  - total: **2,796**
- **Total visitors** = 2,796 / (1 − 0.061) = **2,978**. Spend is ₹2,82,921, or **₹95 per visitor**.
- **Stretch:** the same formula with the stretch inputs gives **6,451** visitors on ₹4,75,636 (₹74 per visitor). The extra spend above ₹3L is released only if the week-6 gate is met.
- **Capacity check for the stretch case:**
  - Day 1 ≈ 4,500 people.
  - The peak hour scales from 400 admissions/h (2025) to ≈ 1,260/h, so we need 8 scan lanes (2,000/h).

**Sensitivity** (base case, moving each driver ±20%):

| Driver | Visitors at −20% | Visitors at +20% |
|---|---:|---:|
| Campus penetration | 2,570 | 3,387 |
| Number of colleges | 2,570 | 3,387 |
| Peer show rate | 2,672 | 3,285 |
| Competitions run | 2,862 | 3,095 |
| Referral coefficient k | 2,886 | 3,070 |

The plan therefore tests campus penetration first, in a week-3 pilot.

**Why believe it:**
- **The rules alone beat 2025's goal on 2025's budget.** Applying our decision rules to 2025 gives 2,460–2,810 visitors (§6).
- **Show rates and channel costs are observed, not assumed.** Only the volume drivers are assumptions, and each has a test.
- **The stretch is ambitious but bounded.** It is ≈1% of the city's students and below IIT-H's 10k+ fest.

---

## 5. Prioritisation framework
**Confidence-weighted cost per incremental visitor** = budget ÷ (expected visitors × confidence), then ordered by dependencies. Confidence measures how directly the 2025 data supports the mechanism:
- **0.9:** the same channel is observed in 2025.
- **0.8:** observed in 2025, but depends on another bet.
- **0.6:** an observed channel with a new hook.
- **0.4:** unproven.

| # | Bet | Base visitors | Budget | ₹/visitor | Confidence | Score |
|---|---|---:|---:|---:|---:|---:|
| 1 | Campus Captains — double down | 1,438 | ₹1,33,764 | 93 | 0.9 | **₹103** |
| 2 | Squad Pass referrals — double down (depends on #1) | 381 | ₹26,657 | 70 | 0.8 | ₹87 |
| 3 | Compete-to-Come — test → scale | 412 | ₹37,500 | 91 | 0.6 | ₹152 |
| 4 | Show-Up Engine — test with 20% holdout | 137 | ₹20,000 | 146 | 0.6 | ₹243 |
| 5 | Intent-gated paid retargeting — small, capped | 200 | ₹40,000 | 200 | 0.4 | ₹500 |

**Rejected or deprioritised, with evidence:**
- **Flat-fee creators:** ₹337 per visitor and a 50% show rate. Only a pay-per-attendee pilot survives.
- **Email nurture:** no lift in attendance.
- **Broad awareness / outdoor advertising:** impressions aren't people, and they can't be attributed to visits.
- **A celebrity headliner:** outside the budget, a binary risk, and it would crush the gate at peak.
- **A per-person no-show model:** see finding 5 in §2.

The table is live and editable on the app's **Strategy bets** page; the score recalculates when you edit it.

---

## 6. Experimentation: leading indicators, thresholds, backtest
**Rule engine** ([`web/src/lib/rules.ts`](web/src/lib/rules.ts)). The thresholds are editable on the Assumptions page.

| Signal | Scale | Flag |
|---|---|---|
| Minimum sample before any verdict | — | 100 registrants |
| High-intent share of identified people | ≥ 55% | < 35% |
| Spend per high-intent person | ≤ ₹150 | > ₹300 |
| Opt-out rate | — | > 6% |
| Cancelled + waitlisted share of registrants | — | > 10% |
| Post-event: show rate / cost per visitor | — | < 65% / > ₹150 |

One flag gives **FIX**; two or more give **STOP**. **SCALE** needs both scale thresholds and no flags. Anything below the minimum sample is **LEARNING**.

**Backtest on 2025** ([`analysis/backtest_rules.py`](analysis/backtest_rules.py), run weekly):
- Paid Social goes **STOP from 23 Feb** (first flagged 9 Feb), and Creators **STOP from 2 Mar**.
- None of the five good channels is ever stopped.
- The minimum-sample rule kept late-ramping Referrals in LEARNING (it looked worst in week 4 and ended best).
- ₹89,200 was spent on the two flagged channels after their stop date, and those registrations produced 275 visitors.
- Redeployed at the peer channels' cost per visitor (1.0×–1.5×), that money gives **+412 to +756 net visitors**, taking 2,050 to **2,462–2,806**.
- Known wrinkle: Organic Search shows two **FIX** weeks (drop rate around 10%). FIX means "investigate", not "stop".

The app's TypeScript rule engine reproduces this backtest verdict-for-verdict (automated test), and the **Decide** page shows the weekly verdict timeline.

Per-bet gates (slide 3) use the **2025 cumulative registration curve as the plan pace**: 12% of registrations by week 3, 42% by week 6, 69% by week 9.

---

## 7. The product
How the product meets the brief:

| Brief requirement | Where |
|---|---|
| **Measure:** full funnel, campaign KPIs, targets vs actuals, conversion, budgets, projections | **Overview**: funnel (anonymous events kept apart from identified people), target version in force, pace vs plan curve, run-rate projection with stated assumptions, budget burn, weekly spend by campaign. **Campaigns**: 16-column scorecard. |
| **Diagnose:** what performs, what doesn't, bottlenecks, drivers of change | Rule verdicts with reasons, weakest funnel stage per campaign vs the portfolio, "What changed in the last 7/14/28 days" with period cost per registrant and verdict changes, weekly verdict history per campaign |
| **Support decisions:** prioritise, allocate, scale / change / stop | **Decide**: rule-based reallocation recommendation, interactive simulator (diminishing returns, small-sample warnings), weekly verdict timeline, budget position. **Strategy bets**: ranked and editable. |
| **Manage execution:** campaigns, tasks, owners, deadlines, action items, with changes updating the analytics | **Tasks** (owner workload, overdue relative to the as-of date, status/owner/due-date editing), campaign status and allocation, initiatives, assumptions, a **Data editor** for the source tables, an **audit log**, and **reset to original** |
| **AI copilot** | Section 8 |

![Campaigns](docs/img/campaigns.png)
![Decide](docs/img/decide.png)

---

## 8. The AI Growth Copilot
*An agent over the app's data, not a chatbot over general marketing knowledge.*

- **Grounded tools (15):**
  - Portfolio overview and campaign scorecard, comparison between dates, time series, bottlenecks, target history, tasks, initiatives, assumptions, reallocation simulation, data quality, data dictionary.
  - **Read-only SQL**, which runs as a restricted Postgres role in a read-only transaction with a timeout and a row limit.
  - An **exact calculator**.
  - These call the *same* functions as the dashboard, so the copilot and the UI can never disagree, and edited data is reflected immediately.
- **Grounding verifier** ([`web/src/lib/copilot/grounding.ts`](web/src/lib/copilot/grounding.ts)): every figure in a draft answer must match a value from this conversation's tool results, the calculator, the user's own message, or the system prompt.
  - **If any figure doesn't match**, the model is told which ones and must recompute them with tools (up to 2 rounds).
  - **If any remain**, the answer shows a visible "⚠ Unverified figures" warning.
  - In testing this caught a real hallucination ("Paid Social: 928 visitors" with no tool call).
- **Data-first rule:** an answer that never looked at the data gets one nudge to check it.
- **Evidence vs assumptions:**
  - Answers label **Fact / Assumption / Inference**.
  - Every answer ends with an evidence footer, and the UI shows the full tool trace.
  - The copilot flags small samples and pre-event projections.
- **Saying "I can't answer that":**
  - The prompt lists what the data does *not* contain: demographics, colleges, revenue, capacity, causal uplift, and dates outside the window.
  - It then gives the closest proxy, with its numbers.
- **Human-in-the-loop execution:**
  - `propose_action` checks the change first, then shows a card; nothing is written until a person clicks Confirm.
  - The same validated mutations as the UI then apply it, audited with actor = copilot.
  - Copilot-created tasks must carry **evidence** (the numbers and date that justify them).
- **Follow-ups:** conversations are saved in threads, so references like "the worst one" or "its owner" resolve correctly.
- **Reliability:**
  - A model fallback chain with per-attempt timeouts.
  - A circuit breaker that knows the error type (quota → 60 s, overload → 10 min, retired model → 24 h).
  - One automatic retry round if every model fails.

![Copilot workflow](docs/img/copilot-workflow.png)
![Copilot data limits](docs/img/copilot-data-limits.png)

**Evaluation:** [`web/scripts/eval-copilot.ts`](web/scripts/eval-copilot.ts) runs 22 cases through the real agent against an isolated copy of the database. It covers:
- facts, calculations, diagnosis and recommendations
- data limits and execution
- follow-ups and **changed data** (spend edited and targets replaced *before* asking)

**Latest full run: 21 / 22 passed** ([`docs/copilot-eval.md`](docs/copilot-eval.md)). Every answer that was returned passed every check, including the grounding verifier. The one failure (case 18) got no answer at all because it hit the free-tier per-minute rate limit during a back-to-back run. Re-run alone, it passes ([`docs/copilot-eval-rerun-18.md`](docs/copilot-eval-rerun-18.md)). Typical latency was 3–8 s.

---

## 9. Architecture & data model
```mermaid
flowchart LR
  XLSX[Original workbook] -->|export_seed.py| SEED[JSON seed]
  SEED --> SRC[(src_* tables\nraw rows incl. duplicates)]
  SRC --> ORIG[(orig_* pristine copy)]
  SRC --> V[v_* views\ndedup by source ID]
  V --> FN[fn_* as-of metric functions\n002_metrics.sql]
  APP[(app tables: tasks, initiatives,\nassumptions, campaign_ops, audit_log, chat)] --> FN
  FN --> LIB[metrics.ts / rules.ts / simulate.ts]
  LIB --> UI[Next.js pages]
  LIB --> TOOLS[Copilot tools]
  TOOLS --> GEM[Gemini function calling]
  GEM --> VER[Grounding verifier] --> CHAT[Copilot UI]
  CHAT -->|Confirm| MUT[mutations.ts + audit] --> APP
  UI -->|server actions| MUT
  MUT --> SRC
```

**Metric definitions** (single source: [`web/db/migrations/002_metrics.sql`](web/db/migrations/002_metrics.sql)):
- **As-of date D:** rows count if their timestamp is before D + 1 day (IST wall clock) and their date is on or before D. Histories use the latest version as of the cutoff, so later outcomes never leak into earlier snapshots.
- **Duplicates:** import retries with the same source ID count once.
- **Who counts:** only `person_type = 'external'` people count toward goals.
- **Visitor:** a distinct external person with ≥ 1 check-in that is `admitted` + `verified`. A walk-in is a visitor with no registration.
- **Attribution:** the campaign recorded on the record (registration campaign; the first verified admission's campaign for visitors; first campaign for identified people). It is a *recorded source*, not causal.
- **Spend:** the net posted ledger, with credits as negative rows.
- **High intent:** brochure download or question submitted.

**Security:**
- The app reaches Postgres only from the server.
- Supabase's auto-generated REST API is closed: row-level security is on, and grants to the `anon` and `authenticated` roles are revoked.
- The copilot's SQL runs as `growth_analyst_ro`, which can only read the cleaned views and app tables.

**Hosting:**
- Vercel serverless functions in `syd1`, next to Supabase (`ap-southeast-2`).
- Connections go through Supabase's transaction pooler with query pipelining disabled (`max_pipeline: 1`) and a small per-instance pool. This was load-tested with 27 concurrent page loads, all returning 200 in about 0.85 s.

---

## 10. Testing
| Test | What it proves |
|---|---|
| `cd web && npm test` (38 tests, Vitest + embedded Postgres) | SQL metrics equal an **independent pandas implementation** ([`analysis/reference_metrics.py`](analysis/reference_metrics.py)) on 10 dates: launch plan, revision day, mid-season, event eve, both event days and post-event credits |
| | Campaign rows reconcile to totals; the daily series sums to the totals |
| | Changed data (spend edit, new walk-in, duplicate import) flows through, doesn't leak into earlier dates, and reset restores the original exactly |
| | The TypeScript rule engine reproduces the Python backtest **for every week** |
| | Simulator, safe calculator, SQL guard (blocks writes, multiple statements, comments, dangerous functions) and grounding verifier |
| `npx tsx scripts/eval-copilot.ts` | 22 real copilot conversations; see [`docs/copilot-eval.md`](docs/copilot-eval.md) |
| `node scripts/ui-check.mjs` | End-to-end in Chrome: ask → proposed task → Confirm → task visible on the Tasks page |
| Load check | 27 concurrent page requests against production, all 200 |

---

## 11. Setup
```bash
cd web
npm install
# Offline: no DATABASE_URL -> embedded Postgres (PGlite) stored in ../.local-db
PGLITE_DIR=../.local-db npx tsx db/setup.ts        # migrate + load the original workbook + demo plan data
echo "GEMINI_API_KEY=your-key" > .env.local
npm run dev                                         # http://localhost:3000
npm test

# Production
#   DATABASE_URL = Supabase *transaction pooler* URI (port 6543)
#   npx tsx db/setup.ts            (add --reseed to reload original data + demo plan)
#   deploy web/ to Vercel with DATABASE_URL and GEMINI_API_KEY; function region syd1
```
Re-run the analysis: `python analysis/growth_model.py`, `python analysis/backtest_rules.py`, `python analysis/reference_metrics.py`.

---

## 12. Tools, plans, what was reused
- **Next.js 16** (App Router, server actions), **React 19**, **Tailwind 4**, **Recharts**, **lucide-react**, **react-markdown**
- **Supabase** Postgres (free plan); **PGlite** (Postgres in WASM) for tests and offline development; **postgres.js**
- **Google Gemini API** (free tier) through `@google/genai`, using function calling. Models: gemini-3.5-flash-lite, 3.1-flash-lite, 3.8-flash, 3.7-flash.
- **Vercel** (Hobby plan)
- **Python / pandas** for the analysis, model and backtest; **Vitest** and **playwright-core** for testing
- **Reused:**
  - the `create-next-app` scaffold
  - library defaults for charts
  - a validated colour palette (categorical slots in a fixed order, status colours reserved for verdicts)
- **Written for this project:** the metric layer, rule engine, simulator, copilot tools, grounding verifier and evaluation.
- **Verified** by the tests above and by cross-checking against the independent pandas implementation.

---

## 13. Known limitations
- **Free-tier Gemini** can be overloaded or rate-limited. The fallback chain and retry make it degrade gracefully, but an answer may occasionally take ~30 s or ask you to retry.
- **No authentication**, by design for review: anyone with the link can edit data. Use *Reset* to restore it. Every change is audited.
- **The plan pace curve is the 2025 registration shape**, so replaying 2025 against it is partly circular. It is meant for the next edition.
- **Per-campaign budget allocations are simulated plan values** (the source data has only a total budget). The simulator is a planning aid, not a causal estimate.
- **The data has no college, demographic, revenue or capacity fields.** The copilot says so rather than guessing.
- **Market sizing uses public secondary sources** (AISHE, news reports); figures are approximate and labelled as such.
