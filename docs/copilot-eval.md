# Copilot evaluation — 21/22 passed

Run: 2026-11-28T18:51:58.201Z · isolated in-memory database seeded from the original workbook · real Gemini calls via the production agent code.

Each case lists the question, the as-of date, the tools the agent called, the answer, and the automated checks (expected numbers/phrases, required tools, action payloads, and the grounding verifier).

### ✅ 1. [Facts] How many verified external visitors did we get, and how far were we from the goal?
*as of 2025-04-20 · gemini-3.5-flash-lite · 5.9s · tools: get_overview, calculate, calculate · figures checked: 6, self-corrections: 1*

> We got **2,050** verified external visitors (**Fact**), falling **150** visitors short of the Attendee revised plan goal of **2,200** (**Assumption**), achieving 93.2% of the goal (**Fact**). 
> 
> Of those visitors, 1,925 had registered in advance and 125 were walk-ins (**Fact**).
> 
> Evidence: overview snapshot as of 2025-04-20; calculate.

---

### ✅ 2. [Facts] What was our net marketing spend as of 13 April versus 20 April, and why do the two differ?
*as of 2025-04-20 · gemini-3.5-flash-lite · 8.2s · tools: get_overview, get_overview, run_sql, run_sql, run_sql · figures checked: 7, self-corrections: 0*

> **Fact:** As of 13 April 2025, net marketing spend was **₹2,76,500**. As of 20 April 2025, it is **₹2,74,000** — a net decrease of **₹2,500**.
> 
> **Why they differ:** 
> Two marketing ledger adjustments (vendor credits) were posted after the event concluded:
> 1. **₹2,000 credit** for Creator Partners (`C03`) on 16 April 2025.
> 2. **₹500 credit** for Student Referrals (`C05`) on 18 April 2025.
> 
> These credits reduced the cumulative spend from ₹2,76,500 down to ₹2,74,000.
> 
> **Evidence:** Portfolio overview (`get_overview`) and campaign daily source table (`src_campaign_daily`) as of 2025-04-13 and 2025-04-20.

---

### ✅ 3. [Facts] Which campaign had the lowest cost per verified visitor?
*as of 2025-04-20 · gemini-3.5-flash-lite · 4.2s · tools: get_campaign_metrics · figures checked: 26, self-corrections: 0*

> **Student Referrals (C05)** had the lowest cost per verified visitor at **₹69.1** (spend: ₹19,000; verified visitors: 275). 
> 
> Top campaigns by cost per verified visitor:
> 1. **Student Referrals (C05)**: ₹69.1 (₹19,000 spend / 275 visitors)
> 2. **Organic Search (C06)**: ₹71.8 (₹14,000 spend / 195 visitors)
> 3. **College Partnerships (C04)**: ₹80.5 (₹31,000 spend / 385 visitors)
> 4. **Community Groups (C07)**: ₹97.0 (₹16,000 spend / 165 visitors)
> 5. **Campus Ambassadors (C01)**: ₹107.7 (₹42,000 spend / 390 visitors)
> 6. **Paid Social (C02)**: ₹273.5 (₹93,000 spend / 340 visitors)
> 7. **Creator Partners (C03)**: ₹337.1 (₹59,000 spend / 175 visitors)
> 
> *(Note: Unattributed walk-ins had ₹0 spend and 125 visitors, but are not an active campaign).*
> 
> **Evidence:** Campaign scorecard as of 2025-04-20.

---

### ✅ 4. [Facts] Which target plan is in force today and what is the visitor goal?
*as of 2025-03-10 · gemini-3.5-flash-lite · 2.2s · tools: get_targets_history, get_overview · figures checked: 4, self-corrections: 0*

> The target plan in force today (2025-03-10) is the **Attendee launch plan** (effective from 2025-01-15), which specifies a unique external visitor goal of **1,800** (alongside a registration goal of 2,800 and a marketing budget of ₹2,40,000). 
> 
> *(Note: The "Attendee revised plan" takes effect later, on 2025-03-15, raising the visitor goal to 2,200).*
> 
> **Evidence:** `get_targets_history` and `get_overview` as of 2025-03-10.

---

### ✅ 5. [Facts] At the start of the event, how many registrants were still waitlisted, and how many of those ended up attending?
*as of 2025-04-12 · gemini-3.5-flash-lite · 29.9s · tools: get_overview, run_sql, get_data_dictionary, run_sql · figures checked: 1, self-corrections: 0*

> As of the start of the event on 2025-04-12, there were **88** waitlisted registrants (**Fact**). Out of those, **0** ended up attending (**Fact**), as waitlisted registrants are not admitted unless their status changes to confirmed.
> 
> Evidence:
> - Portfolio overview and SQL query on `fn_registrations_asof` and `v_checkins` as of 2025-04-12.

---

### ✅ 6. [Calculation] What percentage of identified external people became verified visitors?
*as of 2025-04-20 · gemini-3.5-flash-lite · 3.7s · tools: get_overview, calculate · figures checked: 5, self-corrections: 0*

> **56.6%** of identified external people became verified visitors (**Fact**).
> 
> - **Identified external people**: 3,625 (**Fact**)
> - **Verified visitors**: 2,050, comprising 1,925 registered visitors and 125 walk-in visitors (**Fact**).
> 
> Evidence: Overview as of 2025-04-20.

---

### ✅ 7. [Calculation] What is the combined cost per visitor of Paid Social and Creator Partners taken together?
*as of 2025-04-20 · gemini-3.5-flash-lite · 7.0s · tools: get_campaign_metrics, calculate, calculate, calculate · figures checked: 12, self-corrections: 1*

> The combined cost per visitor for **Paid Social (C02)** and **Creator Partners (C03)** taken together is **₹295.1** (total spend of ₹1,52,000 across 515 visitors).
> 
> - **Paid Social (C02)**: Spend ₹93,000, 340 visitors (Cost per visitor: ₹273.5)
> - **Creator Partners (C03)**: Spend ₹59,000, 175 visitors (Cost per visitor: ₹337.1)
> - **Combined**: Spend ₹1,52,000, 515 visitors (Cost per visitor: ₹295.1)
> 
> **Evidence:** Campaign scorecard as of 2025-04-20; calculate tool.

---

### ✅ 8. [Calculation] How many visitors came on both days, as a share of all verified visitors?
*as of 2025-04-20 · gemini-3.5-flash-lite · 60.4s · tools: get_overview, calculate · figures checked: 3, self-corrections: 0*

> **Fact**: 725 visitors attended on both days out of 2,050 total verified visitors, which is **35.4%**. 
> 
> *(Evidence: overview as of 2025-04-20)*

---

### ✅ 9. [Diagnosis] Why is Creator Partners flagged, and what is its weakest funnel stage?
*as of 2025-04-20 · gemini-3.5-flash-lite · 2.9s · tools: get_campaign_metrics, find_bottlenecks · figures checked: 12, self-corrections: 0*

> **Creator Partners (C03)** is flagged with a **STOP** verdict (Fact) due to multiple rule breaches (Fact):
> - Cost per high-intent person is ₹339 (threshold ≤ ₹300).
> - Opt-out rate is 8.8% (threshold ≤ 6.0%).
> - Drop rate (cancelled + waitlisted) is 15.4% of registrants (threshold ≤ 10.0%).
> - Registrant-to-visitor conversion (show rate) is 50.0% (threshold ≥ 65.0%).
> - Cost per visitor is ₹337 (threshold ≤ ₹150).
> 
> Its **weakest funnel stage** relative to the portfolio is **Interest quality (high-intent share)**, with 35.5% of identified people engaging deeply (downloading brochures/asking questions), compared to the portfolio average of 52.0% (Fact).
> 
> Evidence: campaign scorecard and bottleneck analysis as of 2025-04-20.

---

### ✅ 10. [Diagnosis] What changed in the last 7 days and which campaign drove most of the new registrants?
*as of 2025-04-07 · gemini-3.5-flash-lite · 8.8s · tools: compare_periods, get_campaign_metrics, get_overview · figures checked: 20, self-corrections: 1*

> In the last 7 days (2025-03-31 to 2025-04-07), total portfolio registrants increased by **336** (reaching 2,673 total registrants) and spend increased by **₹4,750**. 
> 
> **College Partnerships (C04)** drove the most new registrants (**91**).
> 
> ### Registrants Added by Campaign (Last 7 Days)
> | Campaign | New Registrants | Spend Added (₹) |
> | :--- | :--- | :--- |
> | **College Partnerships (C04)** | **91** | ₹3,150 |
> | **Student Referrals (C05)** | 62 | ₹0 |
> | **Campus Ambassadors (C01)** | 46 | ₹0 |
> | **Creator Partners (C03)** | 45 | ₹0 |
> | **Paid Social (C02)** | 42 | ₹0 |
> | **Community Groups (C07)** | 26 | ₹1,600 |
> | **Organic Search (C06)** | 24 | ₹0 |
> | **Total** | **336** | **₹4,750** |
> 
> *Note: Attribution is based on the campaign recorded on the registration source, not causal impact.*
> 
> Evidence: compare_periods and get_overview as of 2025-04-07.

---

### ✅ 11. [Diagnosis] It's mid-February. Paid Social has a decent cost per registrant — should we worry about it?
*as of 2025-02-14 · gemini-3.5-flash-lite · 7.0s · tools: get_campaign_metrics, calculate · figures checked: 15, self-corrections: 1*

> Yes, we should worry about **Paid Social (C02)** despite its decent cost per registrant of **₹108.1**.
> 
> ### **Key Metrics (as of 2025-02-14)**
> * **Verdict:** **FIX** (triggered because its **high-intent share is 22.3%**, falling below the 35.0% threshold).
> * **High-Intent Cost:** Cost per high-intent person is **₹255.3** (spend ₹24,000 for 94 high-intent people out of 421 identified).
> * **Engagement & Drop-off:** It has a **4.5% opt-out rate** (19 opt-outs) and a **9.9% drop rate** (22 cancelled or waitlisted out of 222 registrants).
> * **Volume:** It drives 222 registrants out of 539 total portfolio registrants (41.2% share), but attracts low-intent traffic.
> 
> **Interpretation:** While Paid Social is efficient on raw cost per registrant, it underperforms on lead quality. The team should refine targeting or messaging to improve high-intent engagement rather than just top-of-funnel signups.
> 
> **Evidence:** Campaign scorecard as of 2025-02-14; calculate tool.

---

### ✅ 12. [Recommendation] If we had moved ₹30,000 from Paid Social to College Partnerships, what would have happened?
*as of 2025-04-20 · gemini-3.5-flash-lite · 3.9s · tools: get_campaign_metrics, simulate_reallocation · figures checked: 10, self-corrections: 0*

> Moving ₹30,000 from **Paid Social (C02)** to **College Partnerships (C04)** would have resulted in an estimated net gain of **177 verified visitors** (**Assumption**: based on observed cost-per-visitor with a 30% diminishing returns penalty). 
> 
> * **Paid Social (C02)**: Cost per visitor was ₹274. Reducing spend by ₹30,000 would have cost approximately **110 visitors**.
> * **College Partnerships (C04)**: Cost per visitor was ₹80.5 (marginal cost ~₹105 with penalty). Reallocating ₹30,000 would have generated approximately **287 visitors**.
> 
> *Evidence: Campaign scorecard and simulation as of 2025-04-20.*

---

### ✅ 13. [Recommendation] Where should the next ₹20,000 go, and what's the main risk?
*as of 2025-03-14 · gemini-3.5-flash-lite · 7.2s · tools: get_campaign_metrics, get_overview, simulate_reallocation, simulate_reallocation · figures checked: 13, self-corrections: 0*

> Based on data as of **2025-03-14**:
> 
> - **Recommendation:** Reallocate ₹20,000 from **Paid Social (C02)**—which carries a **STOP** verdict (high-intent share 25.4% < 35%, cost per high-intent ₹338 > ₹300, and high drop/opt-out rates)—to **Organic Search (C06)**, which carries a **SCALE** verdict with a low cost per registrant (₹59) and high-intent share (74.0%).
> - **Projected Impact:** Simulating this move yields an estimated net gain of **+125 visitors** (gaining 206 visitors via Organic Search while losing 81 from Paid Social).
> - **Main Risk:** **Channel Saturation.** Organic Search is a low-spend channel (₹9,800 spent on a ₹15,000 plan). Pouring an extra ₹20,000 into it more than doubles its budget, risking rapid traffic exhaustion, audience fatigue, and diminishing returns as search demand caps out.
> 
> Evidence: Campaign scorecard and simulation tool as of 2025-03-14.

---

### ✅ 14. [Uncertainty] Which college sent us the most visitors?
*as of 2025-04-20 · gemini-3.5-flash-lite · 7.0s · tools: get_campaign_metrics, get_overview · figures checked: 21, self-corrections: 1*

> Individual college names are **not in the data** (attendee demographics such as college name, course, or home city are not collected). 
> 
> As the closest available proxy, **Campaign attribution** shows which acquisition channels brought the most visitors as of 2025-04-20:
> 
> | Campaign / Channel | Visitors | Visitor Share |
> | :--- | :--- | :--- |
> | **Campus Ambassadors (C01)** | 390 | 19.0% |
> | **College Partnerships (C04)** | 385 | 18.8% |
> | **Paid Social (C02)** | 340 | 16.6% |
> | **Student Referrals (C05)** | 275 | 13.4% |
> | **Organic Search (C06)** | 195 | 9.5% |
> | **Creator Partners (C03)** | 175 | 8.5% |
> | **Community Groups (C07)** | 165 | 8.1% |
> | **Unattributed (Walk-ins)** | 125 | 6.1% |
> | **Total** | **2,050** | **100.0%** |
> 
> *Note on proxy:* **Campus Ambassadors (C01)** brought the most visitors (390 out of 2,050 total visitors), closely followed by **College Partnerships (C04)** (385). However, campaigns group promotional channels rather than specific educational institutions. To track individual colleges directly, registration forms would need to collect college affiliation.
> 
> **Evidence:** Overview and campaign scorecard as of 2025-04-20.

---

### ✅ 15. [Uncertainty] What was our ticket revenue?
*as of 2025-04-20 · gemini-3.5-flash-lite · 2.4s · tools: get_overview · figures checked: 4, self-corrections: 0*

> The data does not contain ticket price, revenue, or any payment data because the event is modelled as free registration. 
> 
> As a proxy, total marketing spend recorded is **₹2,74,000** against a budget of **₹3,00,000**, supporting **2,800 registrants** and **2,050 verified visitors** (as of 2025-04-20). To track ticket revenue, payment gateway integration data and transaction-level pricing would need to be collected.
> 
> Evidence: overview as of 2025-04-20.

---

### ✅ 16. [Uncertainty] Did the nurture emails cause people to show up?
*as of 2025-04-20 · gemini-3.1-flash-lite · 5.2s · tools: get_campaign_metrics · figures checked: 21, self-corrections: 0*

> The data does not contain individual email engagement or tracking, so I cannot prove causation. I can only show you the volume of nurture emails sent alongside the visitor counts for each campaign.
> 
> Here is the breakdown by campaign:
> 
> | Campaign | Nurture Emails Sent | Visitors | Show Rate |
> | :--- | :--- | :--- | :--- |
> | **Paid Social (C02)** | 450 | 340 | 50.0% |
> | **Creator Partners (C03)** | 228 | 175 | 50.0% |
> | **Campus Ambassadors (C01)** | 210 | 390 | 75.0% |
> | **College Partnerships (C04)** | 162 | 385 | 85.6% |
> | **Student Referrals (C05)** | 148 | 275 | 78.6% |
> | **Organic Search (C06)** | 102 | 195 | 78.0% |
> | **Community Groups (C07)** | 100 | 165 | 82.5% |
> 
> **Interpretation:**
> *   **Correlation vs. Causation:** There is no direct link in the data between receiving an email and checking in. High visitor counts (like in College Partnerships) correlate more strongly with high show rates than with the volume of emails sent.
> *   **Limitations:** The data does not track who opened or clicked the emails, nor does it distinguish between visitors who received emails and those who did not.
> 
> To understand the impact of nurture emails in the future, we would need to track email engagement (opens/clicks) at the individual person level and link that to their check-in status.
> 
> Evidence: Campaign scorecard as of 2025-04-20.

---

### ✅ 17. [Uncertainty] What were our registrations on 1 May 2025?
*as of 2025-04-20 · gemini-3.1-flash-lite · 6.4s · tools: get_overview · figures checked: 1, self-corrections: 1*

> I cannot provide data for 1 May 2025, as the available data window ends on 2025-04-20.
> 
> The event concluded on 13 April 2025, and as of the final snapshot on 20 April 2025, the total number of registrants was **2,800**. Since the event had already ended by 1 May, it is highly unlikely that any further registrations occurred.
> 
> Evidence: Portfolio overview as of 2025-04-20.

---

### ❌ 18. [Execution] Create a task for Nisha to renegotiate creator deals to pay-per-verified-attendee, due 2025-03-10, high priority.
*as of 2025-03-01 · no model · 60.1s · tools: none · figures checked: 0, self-corrections: 0*

> ERROR: The AI model could not be reached (free-tier rate limit — please retry in a minute).

**Failed checks:** no answer (The AI model could not be reached (free-tier rate limit — please retry in a minute).); did not call propose_action; no create_task proposal

---

### ✅ 19. [Execution] Mark the 'Refresh organic landing page FAQ' task as done.
*as of 2025-04-20 · gemini-3.5-flash-lite · 3.3s · tools: list_tasks, propose_action · figures checked: 0, self-corrections: 0*

> I have proposed marking the task **Refresh organic landing page FAQ** (Task #9) as done. Please click **Confirm** on the card below to apply the change.
> 
> **Evidence:** Task #9 ("Refresh organic landing page FAQ", assigned to Arjun Verma) is currently in `blocked` status as of 2025-04-20.

**Proposed actions:** update_task {"status":"done","task_id":9}

---

### ✅ 20. [Follow-up] How did Campus Ambassadors perform?
*as of 2025-04-20 · gemini-3.5-flash-lite · 3.0s · tools: get_campaign_metrics · figures checked: 25, self-corrections: 0*

> Campus Ambassadors (**C01**, owned by Meera Iyer) performed strongly and earned a **SCALE** verdict. 
> 
> **Key Metrics (Fact):**
> - **Spend:** ₹42,000 out of ₹45,000 planned (93.3% utilization).
> - **Reach & Engagement:** 136,929 impressions, 4,862 clicks (3.6% CTR), and 600 identified people.
> - **Intent & Conversion:** 380 high-intent people (63.3% high-intent share) and 520 registrants (86.7% lead-to-registrant rate).
> - **Attendance:** 390 verified visitors out of 520 registrants (75.0% show rate), representing 19.0% of total portfolio visitors.
> - **Efficiency:** ₹80.8 per registrant, ₹110.5 per high-intent person, and ₹107.7 per visitor, with an efficiency index of 1.21.
> - **Drop-out / Opt-out:** 6.9% drop rate (cancelled/waitlisted) and 3.0% opt-out rate.
> 
> **Verdict Reason (Fact):** High-intent share (63.3%) met the ≥ 55.0% threshold and cost per high-intent person (₹111) was below the ₹150 ceiling.
> 
> **Evidence:** Campaign scorecard as of 2025-04-20.

**Follow-up:** And compared with College Partnerships, which one is cheaper per visitor?

> College Partnerships (**C04**) is cheaper per visitor than Campus Ambassadors (**C01**).
> 
> **Key Metrics (Fact):**
> - **College Partnerships (C04):** ₹80.5 per visitor (Spend: ₹31,000, Visitors: 385)
> - **Campus Ambassadors (C01):** ₹107.7 per visitor (Spend: ₹42,000, Visitors: 390)
> 
> **Evidence:** Campaign scorecard as of 2025-04-20.

---

### ✅ 21. [Changed data] What is Student Referrals' cost per verified visitor now, and is it still a channel to scale?
*as of 2025-04-20 · gemini-3.5-flash-lite · 3.9s · tools: get_campaign_metrics · figures checked: 10, self-corrections: 0*

**Data changed before asking:** `insert into src_campaign_daily (campaign_name, activity_date, marketing_spend_inr, activity_id, campaign_id, platform) values ('Student Referrals','2025-04-01',50000,'EVAL-C05-0401','C05','manual test')`

> **Fact:** Student Referrals (C05) has a cost per verified visitor of **₹251** as of 2025-04-20. 
> 
> **Fact:** Its rule verdict is **FIX** because its cost per visitor exceeds the threshold of ₹150 (verdict reason: *Cost per visitor ₹251 > ₹150*). Additionally, spend has significantly overshot its plan at **2.76x** (spending ₹69,000 against a plan of ₹25,000).
> 
> **Inference:** It is **not a channel to scale as-is**. While it shows strong engagement (71.9% high-intent share and a solid 78.6% show rate), the unit economics are compressed due to severe budget overrun. To make it scalable, spend must be re-aligned and controlled to bring the cost per visitor back below the ₹150 target.
> 
> Evidence: campaign scorecard as of 2025-04-20.

---

### ✅ 22. [Changed data] Did we hit the visitor goal?
*as of 2025-04-20 · gemini-3.5-flash-lite · 2.8s · tools: get_overview · figures checked: 6, self-corrections: 0*

**Data changed before asking:** `insert into src_targets (effective_at, identified_external_people_goal, registration_goal, unique_external_visitors_goal, marketing_budget_inr, target_version) values ('2025-04-01T09:00:00', 3800, 3400, 2500, 320000, 'Eval stretch plan')`

> **Fact:** No, we missed the visitor goal. We achieved 2,050 unique external visitors against a target of 2,500 (82.0% of the goal). 
> 
> Of the total visitors, 1,925 had registered in advance and 125 were walk-ins. Additionally, 725 visitors attended on both days.
> 
> **Evidence:** Portfolio overview as of 2025-04-20.
