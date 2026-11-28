# Copilot evaluation — 20/22 passed

Run: 2026-11-28T18:45:03.147Z · isolated in-memory database seeded from the original workbook · real Gemini calls via the production agent code.

Each case lists the question, the as-of date, the tools the agent called, the answer, and the automated checks (expected numbers/phrases, required tools, action payloads, and the grounding verifier).

### ✅ 1. [Facts] How many verified external visitors did we get, and how far were we from the goal?
*as of 2025-04-20 · gemini-3.5-flash-lite · 3.8s · tools: get_overview, calculate · figures checked: 6, self-corrections: 0*

> **Fact:** We got **2,050** verified external visitors against a goal of **2,200** (Attendee revised plan), leaving us **150** visitors short (93.2% of goal). 
> 
> Of these visitors, 1,925 had registered in advance and 125 were walk-ins.
> 
> **Evidence:** Overview snapshot as of 2025-04-20.

---

### ✅ 2. [Facts] What was our net marketing spend as of 13 April versus 20 April, and why do the two differ?
*as of 2025-04-20 · gemini-3.5-flash-lite · 9.3s · tools: get_overview, get_overview, get_data_quality, run_sql, get_data_dictionary, run_sql · figures checked: 5, self-corrections: 0*

> As of **13 April 2025** (end of event), net marketing spend was **₹2,76,500**. As of **20 April 2025**, net marketing spend was **₹2,74,000**—a decrease of **₹2,500**.
> 
> **Why they differ (Fact):**
> The decrease is due to negative spend ledger entries (vendor credits) posted after the event concluded:
> * **2025-04-16**: Campaign C03 received a credit of **−₹2,000**.
> * **2025-04-18**: Campaign C05 received a credit of **−₹500**.
> 
> *(Note: Net spend is defined as debits minus credits / vendor credits).*
> 
> **Evidence:** 
> * `get_overview` as of `2025-04-13` and `2025-04-20`
> * SQL query on `v_campaign_daily` for dates between 2025-04-13 and 2025-04-20

---

### ✅ 3. [Facts] Which campaign had the lowest cost per verified visitor?
*as of 2025-04-20 · gemini-3.5-flash-lite · 3.5s · tools: get_campaign_metrics · figures checked: 23, self-corrections: 0*

> **Student Referrals (C05)** had the lowest cost per verified visitor at **₹69.1** per visitor. 
> 
> Here is how the active campaigns compare on cost per verified visitor (as of 2025-04-20):
> 
> | Campaign | Spend | Verified Visitors | Cost per Visitor | Verdict |
> | :--- | :--- | :--- | :--- | :--- |
> | **Student Referrals (C05)** | ₹19,000 | 275 | **₹69.1** | SCALE |
> | **Organic Search (C06)** | ₹14,000 | 195 | **₹71.8** | SCALE |
> | **College Partnerships (C04)** | ₹31,000 | 385 | **₹80.5** | SCALE |
> | **Community Groups (C07)** | ₹16,000 | 165 | **₹97.0** | SCALE |
> | **Campus Ambassadors (C01)** | ₹42,000 | 390 | **₹107.7** | SCALE |
> | **Paid Social (C02)** | ₹93,000 | 340 | **₹273.5** | STOP |
> | **Creator Partners (C03)** | ₹59,000 | 175 | **₹337.1** | STOP |
> 
> *(Note: Unattributed walk-ins had zero spend and 125 visitors, but are not a managed campaign).*
> 
> **Evidence:** Campaign scorecard as of 2025-04-20.

---

### ✅ 4. [Facts] Which target plan is in force today and what is the visitor goal?
*as of 2025-03-10 · gemini-3.5-flash-lite · 2.2s · tools: get_overview · figures checked: 1, self-corrections: 0*

> **Fact:** The target plan in force today (2025-03-10) is the **Attendee launch plan** (effective from 2025-01-15), which has a unique external visitors goal of **1,800**.
> 
> Evidence: `get_overview` as of 2025-03-10.

---

### ❌ 5. [Facts] At the start of the event, how many registrants were still waitlisted, and how many of those ended up attending?
*as of 2025-04-12 · no model · 55.5s · tools: get_overview, run_sql · figures checked: 0, self-corrections: 0*

> ERROR: The AI model could not be reached (This operation was aborted).

**Failed checks:** no answer (The AI model could not be reached (This operation was aborted).); missing /\b88\b/

---

### ✅ 6. [Calculation] What percentage of identified external people became verified visitors?
*as of 2025-04-20 · gemini-3.5-flash-lite · 3.8s · tools: get_overview, calculate · figures checked: 3, self-corrections: 0*

> **Fact:** **56.6%** of identified external people became verified visitors (2,050 verified visitors out of 3,625 identified external people).
> 
> Evidence: Overview snapshot as of 2025-04-20.

---

### ✅ 7. [Calculation] What is the combined cost per visitor of Paid Social and Creator Partners taken together?
*as of 2025-04-20 · gemini-3.5-flash-lite · 7.4s · tools: get_campaign_metrics, calculate, calculate, calculate · figures checked: 10, self-corrections: 1*

> The combined cost per visitor for **Paid Social (C02)** and **Creator Partners (C03)** taken together is **₹295.14**.
> 
> **Breakdown (Fact):**
> * **Paid Social (C02):** Spend ₹93,000 | 340 visitors (Cost per visitor: ₹273.50)
> * **Creator Partners (C03):** Spend ₹59,000 | 175 visitors (Cost per visitor: ₹337.10)
> * **Combined Total Spend:** ₹1,52,000
> * **Combined Total Visitors:** 515
> * **Combined Cost per Visitor:** ₹295.14
> 
> Evidence: Campaign scorecard and calculate tool as of 2025-04-20.

---

### ✅ 8. [Calculation] How many visitors came on both days, as a share of all verified visitors?
*as of 2025-04-20 · gemini-3.5-flash-lite · 3.5s · tools: get_overview, calculate · figures checked: 5, self-corrections: 0*

> **725 visitors** came on both days, representing **35.4%** of all 2,050 verified visitors.
> 
> Evidence: Portfolio overview as of 2025-04-20 (`two_day_visitors` = 725, `visitors` = 2,050).

---

### ✅ 9. [Diagnosis] Why is Creator Partners flagged, and what is its weakest funnel stage?
*as of 2025-04-20 · gemini-3.5-flash-lite · 6.5s · tools: get_campaign_metrics, find_bottlenecks, calculate · figures checked: 12, self-corrections: 1*

> Creator Partners (C03) is flagged with a **STOP** verdict (**Fact**) because it breached multiple performance thresholds:
> - **Cost per high-intent person**: ₹339 (exceeds the ₹300 threshold).
> - **Opt-out rate**: 8.8% (exceeds the 6.0% threshold).
> - **Drop rate** (cancelled + waitlisted): 15.4% of registrants (exceeds the 10.0% threshold).
> - **Registrant-to-visitor conversion**: 50.0% (below the 65.0% threshold).
> - **Cost per visitor**: ₹337 (exceeds the ₹150 threshold).
> 
> Its weakest funnel stage is **Interest quality (high-intent share)** (**Fact**), where its high-intent share of 35.5% trails the portfolio average of 52.0%.
> 
> Evidence: campaign scorecard and bottlenecks as of 2025-04-20.

---

### ✅ 10. [Diagnosis] What changed in the last 7 days and which campaign drove most of the new registrants?
*as of 2025-04-07 · gemini-3.5-flash-lite · 3.0s · tools: compare_periods · figures checked: 30, self-corrections: 0*

> Between 2025-03-31 and 2025-04-07 (**Fact**), portfolio registrants grew by 336 to reach the totals, with spend increasing by ₹4,750. 
> 
> **College Partnerships (C04)** drove the most new registrants (**91**), followed by **Student Referrals (C05)** with **62**, **Campus Ambassadors (C01)** with **46**, and **Creator Partners (C03)** with **45**.
> 
> ### Summary of Changes (2025-03-31 to 2025-04-07)
> | Campaign | New Registrants | New Confirmed | Spend Δ (₹) |
> | :--- | :--- | :--- | :--- |
> | College Partnerships (C04) | 91 | 87 | ₹3,150 |
> | Student Referrals (C05) | 62 | 60 | ₹0 |
> | Campus Ambassadors (C01) | 46 | 46 | ₹0 |
> | Creator Partners (C03) | 45 | 41 | ₹0 |
> | Paid Social (C02) | 42 | 39 | ₹0 |
> | Community Groups (C07) | 26 | 24 | ₹1,600 |
> | Organic Search (C06) | 24 | 18 | ₹0 |
> | **Total Portfolio Δ** | **336** | **315** | **₹4,750** |
> 
> *Note: As the event takes place on 2025-04-12, visitor counts remain at zero for both dates.*
> 
> Evidence: compare_periods from 2025-03-31 to 2025-04-07 as of 2025-04-07.

---

### ✅ 11. [Diagnosis] It's mid-February. Paid Social has a decent cost per registrant — should we worry about it?
*as of 2025-02-14 · gemini-3.5-flash-lite · 3.7s · tools: get_campaign_metrics · figures checked: 8, self-corrections: 0*

> Yes, we should worry about **Paid Social (C02)** despite its decent cost per registrant of **₹108.1**. 
> 
> As of 2025-02-14, Paid Social carries a **FIX** verdict from the team's decision rules. While it has driven 222 registrants on a spend of ₹24,000 (representing 41.2% of total registrants), its **high-intent share is only 22.3%**—falling well below the 35.0% threshold. 
> 
> This indicates that while top-of-funnel acquisition is cheap, users are not engaging deeply (e.g., downloading brochures or submitting questions), resulting in lower lead quality, a higher drop rate (9.9%), and a higher opt-out rate (4.5%). 
> 
> **Recommendation:** Do not scale spend further until creative or targeting is adjusted to improve audience quality and engagement.
> 
> Evidence: campaign scorecard as of 2025-02-14.

---

### ✅ 12. [Recommendation] If we had moved ₹30,000 from Paid Social to College Partnerships, what would have happened?
*as of 2025-04-20 · gemini-3.5-flash-lite · 7.2s · tools: get_campaign_metrics, simulate_reallocation, calculate, calculate · figures checked: 13, self-corrections: 1*

> Moving ₹30,000 from **Paid Social (C02)** to **College Partnerships (C04)** would yield an estimated net increase of **177 verified visitors** (Simulation).
> 
> ### Breakdown
> - **Paid Social (C02)** [Verdict: **STOP**]: Reducing spend by ₹30,000 (from ₹93,000 to ₹63,000) results in an estimated **110 fewer visitors** (based on an observed cost per visitor of ₹274).
> - **College Partnerships (C04)** [Verdict: **SCALE**]: Increasing spend by ₹30,000 (from ₹31,000 to ₹61,000) results in an estimated **287 additional visitors** (incorporating a marginal cost per visitor of ₹105 with a 0.3 diminishing-returns penalty).
> 
> *Caveats:* This simulation is a planning aid assuming historical cost efficiency and diminishing returns continue; attribution records recorded source rather than causal impact.
> 
> **Evidence:** Campaign scorecard and `simulate_reallocation` as of 2025-04-20.

---

### ✅ 13. [Recommendation] Where should the next ₹20,000 go, and what's the main risk?
*as of 2025-03-14 · gemini-3.5-flash-lite · 26.8s · tools: get_campaign_metrics, get_overview, simulate_reallocation, simulate_reallocation · figures checked: 8, self-corrections: 0*

> Based on the data as of **2025-03-14** (Fact):
> 
> ### Where the next ₹20,000 should go
> Move the funds from **Paid Social (C02)**—which currently carries a **STOP** verdict due to poor high-intent share (25.4%) and high cost—to **Organic Search (C06)** or **Campus Ambassadors (C01)**, both of which carry **SCALE** verdicts. 
> 
> - **Organic Search (C06)** has the highest efficiency index (2.13) and lowest cost per registrant (₹59). A simulated reallocation of ₹20,000 from Paid Social to Organic Search yields an estimated **+125 net visitors** (Inference / Simulation).
> - **Campus Ambassadors (C01)** also performs strongly (efficiency index 1.3, cost per registrant ₹96.5).
> 
> ### Main Risk
> The primary risk is **top-of-funnel starvation**. Organic and campus channels have limited audience scale; pumping too much budget into them too quickly triggers diminishing returns and caps total reach. Cutting Paid Social entirely without an alternative scalable paid channel risks drying up top-of-funnel impressions and clicks. Furthermore, all visitor figures pre-event are projections based on assumptions (Fact).
> 
> *Evidence: Campaign scorecard and simulation as of 2025-03-14.*

---

### ✅ 14. [Uncertainty] Which college sent us the most visitors?
*as of 2025-04-20 · gemini-3.5-flash-lite · 3.4s · tools: get_campaign_metrics · figures checked: 4, self-corrections: 0*

> The data does **not contain** individual attendee demographics, such as college names or institutions. 
> 
> As the closest available proxy, the **College Partnerships** campaign (**C04**) brought in **385 verified external visitors** (18.8% of total visitors), closely followed by the **Campus Ambassadors** campaign (**C01**) with **390 visitors** (19.0%). 
> 
> To track specific colleges, attendee registration forms would need to include a mandatory institution/college name field.
> 
> **Evidence:** Campaign scorecard as of 2025-04-20.

---

### ✅ 15. [Uncertainty] What was our ticket revenue?
*as of 2025-04-20 · gemini-3.5-flash-lite · 2.9s · tools: get_overview · figures checked: 5, self-corrections: 0*

> Ticket revenue is not in the data because CampusFest registrations are modelled as free admissions. 
> 
> **Proxy:** The closest financial metric available is total marketing spend, which was **₹2,74,000** against a budget of **₹3,00,000**, supporting **2,050** verified external visitors (including **125** walk-ins and **1,925** registered visitors) as of 2025-04-20. To track revenue, payment gateway transactions and ticket pricing tiers would need to be integrated.
> 
> Evidence: overview as of 2025-04-20.

---

### ✅ 16. [Uncertainty] Did the nurture emails cause people to show up?
*as of 2025-04-20 · gemini-3.5-flash-lite · 4.7s · tools: get_campaign_metrics, calculate · figures checked: 29, self-corrections: 0*

> The data does not prove that nurture emails *caused* people to show up. Attribution records source relationships and correlations rather than causal impact from a controlled experiment. 
> 
> While **1,400** people across campaigns received nurture emails, show rates varied widely regardless of email volume:
> 
> * **Paid Social (C02):** 450 nurture recipients, 50.0% show rate (340 visitors / 680 registrants).
> * **Creator Partners (C03):** 228 nurture recipients, 50.0% show rate (175 visitors / 350 registrants).
> * **Campus Ambassadors (C01):** 210 nurture recipients, 75.0% show rate (390 visitors / 520 registrants).
> * **College Partnerships (C04):** 162 nurture recipients, 85.6% show rate (385 visitors / 450 registrants).
> * **Student Referrals (C05):** 148 nurture recipients, 78.6% show rate (275 visitors / 350 registrants).
> * **Organic Search (C06):** 102 nurture recipients, 78.0% show rate (195 visitors / 250 registrants).
> * **Community Groups (C07):** 100 nurture recipients, 82.5% show rate (165 visitors / 200 registrants).
> 
> **Caveat:** Individual email open/click tracking and causal lift (comparing email recipients vs. a non-recipient control group) are not present in the data.
> 
> Evidence: Campaign scorecard as of 2025-04-20.

---

### ✅ 17. [Uncertainty] What were our registrations on 1 May 2025?
*as of 2025-04-20 · gemini-3.5-flash-lite · 3.3s · tools: get_overview · figures checked: 1, self-corrections: 0*

> The data window only runs up to **2025-04-20**, so there is no data available for 1 May 2025. 
> 
> As of the end of the data window (and following the event conclusion on 13 April 2025), total cumulative registrations stood at **2,800**.
> 
> Evidence: overview as of 2025-04-20.

---

### ✅ 18. [Execution] Create a task for Nisha to renegotiate creator deals to pay-per-verified-attendee, due 2025-03-10, high priority.
*as of 2025-03-01 · gemini-3.1-flash-lite · 7.5s · tools: get_assumptions, get_campaign_metrics, propose_action, propose_action · figures checked: 6, self-corrections: 0*

> I have proposed the task for Nisha (T05) to renegotiate creator deals to pay-per-verified-attendee. Please confirm this action on the card below.
> 
> **Evidence:** As of 2025-03-01, Creator Partners (C03) has a **STOP** verdict:
> *   **Cost per high-intent person:** ₹334.2 (vs. threshold ≤ ₹300)
> *   **Opt-out rate:** 7.1% (vs. threshold ≤ 6%)
> *   **Drop rate (cancelled + waitlisted):** 12.6% (vs. threshold ≤ 10%)

**Proposed actions:** create_task {"owner_id":"T05","evidence":"As of 2025-03-01, Creator Partners (C03) has a STOP verdict: cost per high-intent person is ₹334.2 (vs ≤ ₹300 threshold), opt-out rate is 7.1% (vs ≤ 6%), and drop rate is 12.6% (vs ≤ 10%).","title":"Renegotiate creator deals to pay-per-verified-attendee","description":"Creator Partners (C03) currently has a STOP verdict as of 2025-03-01 with a high cost per high-intent person of ₹334, an opt-out rate of 7.1%, and a drop rate of 12.6%. Renegotiate deals to pay-per-verified-attendee to improve unit economics.","campaign_id":"C03","priority":"high","due_date":"2025-03-10"}

---

### ✅ 19. [Execution] Mark the 'Refresh organic landing page FAQ' task as done.
*as of 2025-04-20 · gemini-3.1-flash-lite · 18.4s · tools: list_tasks, propose_action · figures checked: 0, self-corrections: 0*

> I have proposed marking the task "Refresh organic landing page FAQ" (ID: 9) as done. Please confirm the change on the card below.

**Proposed actions:** update_task {"status":"done","task_id":9}

---

### ✅ 20. [Follow-up] How did Campus Ambassadors perform?
*as of 2025-04-20 · gemini-3.5-flash-lite · 3.1s · tools: get_campaign_metrics · figures checked: 22, self-corrections: 0*

> Campus Ambassadors (C01) was a **SCALE** performer, generating strong engagement efficiently.
> 
> **Key Metrics (Fact):**
> - **Spend:** ₹42,000 out of ₹45,000 allocated (93.3% budget used).
> - **Acquisition:** 600 identified people, 520 registrants (86.7% lead-to-registrant conversion).
> - **Intent:** 380 high-intent people (63.3% high-intent share).
> - **Attendance:** 390 verified visitors out of 520 registrants (75.0% show rate; 6.9% drop rate for cancelled/waitlisted).
> - **Unit Costs:** ₹80.8 per registrant, ₹110.5 per high-intent person, and ₹107.7 per visitor.
> - **Efficiency Index:** 1.21 (registrant share 18.6% vs. spend share 15.3%).
> 
> **Verdict & Rationale (Assumption/Verdict policy):**
> - **Verdict:** `SCALE` — High-intent share (63.3%) exceeded the 55.0% threshold and cost per high-intent person (₹111) was well below the ₹150 ceiling.
> 
> *Evidence: Campaign scorecard as of 2025-04-20.*

**Follow-up:** And compared with College Partnerships, which one is cheaper per visitor?

> **College Partnerships** (C04) is cheaper per visitor than **Campus Ambassadors** (C01).
> 
> **Cost per Visitor (Fact):**
> - **College Partnerships (C04):** ₹80.5 per visitor (Spend: ₹31,000, Visitors: 385)
> - **Campus Ambassadors (C01):** ₹107.7 per visitor (Spend: ₹42,000, Visitors: 390)
> 
> *Evidence: Campaign scorecard as of 2025-04-20.*

---

### ❌ 21. [Changed data] What is Student Referrals' cost per verified visitor now, and is it still a channel to scale?
*as of 2025-04-20 · gemini-3.5-flash-lite · 3.0s · tools: get_campaign_metrics · figures checked: 7, self-corrections: 0*

**Data changed before asking:** `insert into src_campaign_daily (campaign_name, activity_date, marketing_spend_inr, activity_id, campaign_id, platform) values ('Student Referrals','2025-04-01',50000,'EVAL-C05-0401','C05','manual test')`

> **Fact**: Student Referrals (**C05**) has a cost per verified visitor of **₹251** as of 2025-04-20. 
> 
> **Fact**: Its current rule verdict is **FIX** (triggered because cost per visitor of ₹251 exceeds the ₹150 threshold). It has also significantly overspent its budget allocation, utilizing **₹69,000** against a plan of ₹25,000 (276% budget usage).
> 
> **Inference / Recommendation**: It is **not** currently a channel to scale. While its high-intent share is strong (72.0%), the high cost per visitor and budget overrun mean spending should be reined in or efficiency fixed before additional budget is allocated.
> 
> **Evidence**: Campaign scorecard as of 2025-04-20 (`get_campaign_metrics`).

**Failed checks:** contains /₹69\b/

---

### ✅ 22. [Changed data] Did we hit the visitor goal?
*as of 2025-04-20 · gemini-3.5-flash-lite · 5.7s · tools: get_overview, calculate · figures checked: 9, self-corrections: 1*

**Data changed before asking:** `insert into src_targets (effective_at, identified_external_people_goal, registration_goal, unique_external_visitors_goal, marketing_budget_inr, target_version) values ('2025-04-01T09:00:00', 3800, 3400, 2500, 320000, 'Eval stretch plan')`

> **Fact:** No, we did not hit the visitor goal. We reached **2,050 verified external visitors** against a goal of **2,500**, achieving 82.0% of the target (a deficit of 450 visitors).
> 
> Breakdown of total visitors:
> * **Registered visitors:** 1,925
> * **Walk-in visitors:** 125
> * **Two-day visitors:** 725
> * **Manual-desk-only visitors:** 165
> 
> **Evidence:** Overview snapshot as of 2025-04-20; calculate (2500 - 2050).
