# Copilot evaluation — 20/22 passed

Run: 2026-11-28T16:28:52.768Z · isolated in-memory database seeded from the original workbook · real Gemini calls via the production agent code.

Each case lists the question, the as-of date, the tools the agent called, the answer, and the automated checks (expected numbers/phrases, required tools, action payloads, and the grounding verifier).

### ✅ 1. [Facts] How many verified external visitors did we get, and how far were we from the goal?
*as of 2025-04-20 · gemini-3.5-flash-lite · 44.8s · tools: get_overview, calculate · figures checked: 6, self-corrections: 0*

> **Fact:** We got **2,050** verified external visitors against a goal of **2,200** (93.2% of the goal, falling short by **150** visitors). Of these, 1,925 were registered visitors and 125 were walk-ins.
> 
> **Evidence:** Overview as of 2025-04-20.

---

### ✅ 2. [Facts] What was our net marketing spend as of 13 April versus 20 April, and why do the two differ?
*as of 2025-04-20 · gemini-3.5-flash-lite · 12.6s · tools: get_overview, get_overview, get_data_quality, run_sql, run_sql, run_sql, run_sql, run_sql · figures checked: 5, self-corrections: 0*

> As of 13 April 2025, net marketing spend was **₹2,76,500**, whereas as of 20 April 2025, it was **₹2,74,000**—a decrease of **₹2,500**.
> 
> **Why they differ (Fact):**
> The difference is due to post-event vendor credits / adjustments posted after 13 April:
> - **₹2,000** credit on Campaign C03 on 16 April 2025.
> - **₹500** credit on Campaign C05 on 18 April 2025.
> 
> **Evidence:** Overview API (`as_of` 2025-04-13 and 2025-04-20); `v_campaign_daily` query.

---

### ✅ 3. [Facts] Which campaign had the lowest cost per verified visitor?
*as of 2025-04-20 · gemini-3.5-flash-lite · 3.9s · tools: get_campaign_metrics · figures checked: 26, self-corrections: 0*

> **Student Referrals (C05)** had the lowest cost per verified visitor at **₹69.1** (spend ₹19,000 for 275 verified visitors).
> 
> Here is how all campaigns compare:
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
> *(Note: Unattributed walk-ins had ₹0 spend and 125 visitors, but are not a managed marketing campaign).*
> 
> **Evidence:** Campaign scorecard as of 2025-04-20 (`get_campaign_metrics`).

---

### ✅ 4. [Facts] Which target plan is in force today and what is the visitor goal?
*as of 2025-03-10 · gemini-3.5-flash-lite · 4.3s · tools: get_targets_history, get_overview · figures checked: 3, self-corrections: 0*

> As of 2025-03-10, the target plan in force is **Attendee launch plan** (effective since 2025-01-15). 
> 
> The unique external visitor goal under this plan is **1,800** (alongside a registration goal of 2,800 and an identified external people goal of 3,200).
> 
> Evidence: `get_overview` and `get_targets_history` as of 2025-03-10.

---

### ✅ 5. [Facts] At the start of the event, how many registrants were still waitlisted, and how many of those ended up attending?
*as of 2025-04-12 · gemini-3.5-flash-lite · 9.1s · tools: get_overview, run_sql, get_data_dictionary, run_sql, run_sql · figures checked: 1, self-corrections: 0*

> As of the start of the event (2025-04-12), there were **88** registrants who were still waitlisted (**Fact**: overview as of 2025-04-12). 
> 
> Of those waitlisted registrants, **0** ended up attending as verified visitors (**Fact**: SQL analysis of registration history and check-ins).
> 
> Evidence: overview and SQL query as of 2025-04-12.

---

### ✅ 6. [Calculation] What percentage of identified external people became verified visitors?
*as of 2025-04-20 · gemini-3.5-flash-lite · 5.6s · tools: get_overview, calculate, calculate · figures checked: 6, self-corrections: 0*

> **56.6%** of identified external people became verified visitors (2,050 visitors out of 3,625 identified people). 
> 
> If looking strictly at registered visitors who were identified, **53.1%** became verified visitors (1,925 registered visitors, plus 125 walk-in visitors who were not previously identified).
> 
> **Evidence:** Portfolio overview as of 2025-04-20.

---

### ✅ 7. [Calculation] What is the combined cost per visitor of Paid Social and Creator Partners taken together?
*as of 2025-04-20 · gemini-3.1-flash-lite · 9.6s · tools: get_campaign_metrics, calculate, calculate, calculate, calculate · figures checked: 7, self-corrections: 1*

> The combined cost per visitor for Paid Social (C02) and Creator Partners (C03) is **₹295.15**.
> 
> This is based on the following figures from the campaign scorecard:
> 
> *   **Total Spend:** ₹1,52,000 (Paid Social: ₹93,000 + Creator Partners: ₹59,000)
> *   **Total Visitors:** 515 (Paid Social: 340 + Creator Partners: 175)
> 
> Evidence: Campaign scorecard as of 2025-04-20; calculations for total spend, total visitors, and cost per visitor.

---

### ✅ 8. [Calculation] How many visitors came on both days, as a share of all verified visitors?
*as of 2025-04-20 · gemini-3.1-flash-lite · 5.0s · tools: get_overview, calculate · figures checked: 3, self-corrections: 0*

> **Fact:** Out of 2,050 total verified external visitors, 725 attended on both days. This represents 35.4% of all verified visitors.
> 
> Evidence: Portfolio overview as of 2025-04-20.

---

### ✅ 9. [Diagnosis] Why is Creator Partners flagged, and what is its weakest funnel stage?
*as of 2025-04-20 · gemini-3.1-flash-lite · 8.8s · tools: get_campaign_metrics, find_bottlenecks · figures checked: 13, self-corrections: 1*

> Creator Partners (C03) is flagged as **STOP** because it is significantly underperforming against multiple efficiency and quality thresholds.
> 
> **Why it is flagged:**
> The campaign failed five key performance rules:
> *   **Cost Efficiency:** Spend per high-intent person (₹339) and cost per visitor (₹337) both exceed the maximum allowed thresholds (₹300 and ₹150, respectively).
> *   **Engagement Quality:** The opt-out rate (8.8%) is higher than the 6.0% limit.
> *   **Conversion Reliability:** The drop rate (cancelled + waitlisted) is 15.4% (limit 10.0%), and the registrant-to-visitor conversion rate is 50.0% (limit 65.0%).
> 
> **Weakest Funnel Stage:**
> The campaign's weakest stage is **Interest quality (high-intent share)**. Its high-intent share is 35.5%, compared to the portfolio average of 52.0%, resulting in a performance gap of -0.3175.
> 
> Evidence: Campaign scorecard and bottleneck analysis as of 2025-04-20.

---

### ✅ 10. [Diagnosis] What changed in the last 7 days and which campaign drove most of the new registrants?
*as of 2025-04-07 · gemini-3.1-flash-lite · 4.7s · tools: compare_periods · figures checked: 16, self-corrections: 0*

> In the last 7 days (2025-03-31 to 2025-04-07), the portfolio added **336 new registrants** and **170 identified people**, with a total spend of **₹4,750**.
> 
> **College Partnerships (C04)** drove the most new registrants in this period.
> 
> ### Registrant Growth by Campaign (Last 7 Days)
> 
> | Campaign | New Registrants |
> | :--- | :--- |
> | **College Partnerships (C04)** | **91** |
> | Student Referrals (C05) | 62 |
> | Campus Ambassadors (C01) | 46 |
> | Creator Partners (C03) | 45 |
> | Paid Social (C02) | 42 |
> | Community Groups (C07) | 26 |
> | Organic Search (C06) | 24 |
> 
> **Key Changes:**
> *   **Registrants:** The portfolio grew by 336 registrants.
> *   **Confirmed Status:** 315 people moved to "confirmed" status.
> *   **High-Intent:** 133 new high-intent people were identified.
> *   **Spend:** ₹4,750 was spent, primarily on College Partnerships (₹3,150) and Community Groups (₹1,600).
> 
> *Evidence: compare_periods (2025-03-31 to 2025-04-07).*

---

### ✅ 11. [Diagnosis] It's mid-February. Paid Social has a decent cost per registrant — should we worry about it?
*as of 2025-02-14 · gemini-3.1-flash-lite · 6.0s · tools: get_campaign_metrics · figures checked: 5, self-corrections: 0*

> Yes, you should be concerned about the quality of the traffic, even if the cost per registrant looks efficient.
> 
> **Fact:** As of 2025-02-14, Paid Social (C02) has a cost per registrant of ₹108.1, which is one of the most efficient campaigns. However, the campaign is currently flagged with a **FIX** verdict.
> 
> **Evidence:**
> | Metric | Paid Social (C02) |
> | :--- | :--- |
> | **Cost per Registrant** | ₹108.1 |
> | **High-Intent Share** | 22.3% |
> | **Verdict** | **FIX** |
> | **Reason** | High-intent share (22.3%) is below the 35.0% threshold. |
> 
> **Inference:** While you are acquiring registrants cheaply, they are not engaging with high-intent actions (like downloading the brochure or asking questions) at the rate required by your strategy. If you continue to scale this without improving the quality, you risk filling your funnel with low-intent registrants who are less likely to convert to verified visitors.
> 
> I recommend investigating the landing page or ad creative to see if they are attracting a less relevant audience. Would you like me to check the bottlenecks for this campaign to see where the drop-off is happening?

---

### ✅ 12. [Recommendation] If we had moved ₹30,000 from Paid Social to College Partnerships, what would have happened?
*as of 2025-04-20 · gemini-3.1-flash-lite · 5.9s · tools: get_campaign_metrics, simulate_reallocation · figures checked: 8, self-corrections: 0*

> Moving ₹30,000 from Paid Social (C02) to College Partnerships (C04) is estimated to result in a **net gain of 177 verified visitors**.
> 
> This estimate is based on the observed performance of both campaigns:
> *   **Paid Social (C02)** has a high cost per visitor (₹274) and is currently flagged as **STOP** due to poor high-intent share (25.4%) and high drop rates.
> *   **College Partnerships (C04)** is a **SCALE** campaign with a much lower cost per visitor (₹80.5).
> 
> **Simulation Details:**
> *   **Lost from Paid Social:** ~110 visitors (based on its average cost per visitor).
> *   **Gained from College Partnerships:** ~287 visitors (accounting for a 30% diminishing returns penalty on the added spend).
> 
> **Caveat:** This is a planning simulation based on past performance. It assumes that College Partnerships can maintain its efficiency at a higher scale, which is not guaranteed.
> 
> Evidence: `simulate_reallocation` (as of 2025-04-20).

---

### ✅ 13. [Recommendation] Where should the next ₹20,000 go, and what's the main risk?
*as of 2025-03-14 · gemini-3.1-flash-lite · 10.3s · tools: get_campaign_metrics, find_bottlenecks, get_assumptions, simulate_reallocation · figures checked: 13, self-corrections: 0*

> You should reallocate the ₹20,000 from **Paid Social (C02)** and **Creator Partners (C03)** into **Organic Search (C06)**.
> 
> Both Paid Social and Creator Partners are currently flagged as **STOP** due to high costs per high-intent person (₹338 and ₹392 respectively, vs. the ₹300 threshold) and high drop rates. Organic Search is your most efficient channel, with a cost per high-intent person of just ₹62.
> 
> ### Simulation: Reallocating ₹20,000 to Organic Search
> | Move | Net Visitor Impact |
> | :--- | :--- |
> | ₹10,000 from Paid Social (C02) → Organic Search (C06) | +63 visitors |
> | ₹10,000 from Creator Partners (C03) → Organic Search (C06) | +82 visitors |
> | **Total Estimated Gain** | **+145 visitors** |
> 
> ### Main Risk
> The primary risk is **audience saturation**. Organic Search relies on existing interest; scaling it aggressively may yield diminishing returns faster than the simulation assumes (the model applies a 30% penalty to marginal efficiency). Additionally, these figures are **pre-event projections** based on registration data; actual visitor conversion (show rate) is not yet observed.
> 
> **Proposed Action:**
> I can propose updating the budget allocations for these campaigns. Would you like me to proceed with these changes?
> 
> Evidence: *Campaign scorecard and bottleneck analysis as of 2025-03-14; reallocation simulation (diminishing returns 0.3).*

---

### ❌ 14. [Uncertainty] Which college sent us the most visitors?
*as of 2025-04-20 · gemini-3.1-flash-lite · 2.5s · tools: none · figures checked: 0, self-corrections: 0*

> I cannot answer that because the data does not contain college names or any demographic information about attendees.
> 
> The closest proxy available is **campaign attribution**, which tracks which marketing channel or campaign drove the most verified visitors. Would you like to see the breakdown of verified visitors by campaign instead?
> 
> Evidence: Data dictionary (limitations).

**Failed checks:** missing /College Partnerships|Campus Ambassadors|C0[14]/

---

### ✅ 15. [Uncertainty] What was our ticket revenue?
*as of 2025-04-20 · gemini-3.1-flash-lite · 1.7s · tools: none · figures checked: 0, self-corrections: 0*

> The data does not contain ticket revenue or any payment information, as the event is modelled as a free registration.
> 
> Evidence: Data dictionary (definitions of available metrics).

---

### ✅ 16. [Uncertainty] Did the nurture emails cause people to show up?
*as of 2025-04-20 · gemini-3.1-flash-lite · 2.2s · tools: none · figures checked: 0, self-corrections: 0*

> The data does not contain causal or incremental impact analysis, so I cannot confirm if nurture emails *caused* people to show up. Attribution data only records the source associated with a person's registration or check-in, which is a correlation, not proof of causation.
> 
> To understand the role of nurture emails, I can provide the performance metrics for that campaign (if it exists in the data) to show its contribution to the funnel.
> 
> Would you like me to pull the scorecard for the nurture email campaign to see its registration and visitor numbers?
> 
> Evidence: System instructions on causal impact; data dictionary.

---

### ✅ 17. [Uncertainty] What were our registrations on 1 May 2025?
*as of 2025-04-20 · gemini-3.1-flash-lite · 1.8s · tools: none · figures checked: 0, self-corrections: 0*

> The data window for CampusFest 2025 is 2025-01-15 to 2025-04-20. I do not have any data for 1 May 2025, as it falls outside the available dataset.
> 
> Evidence: Data window 2025-01-15 to 2025-04-20.

---

### ✅ 18. [Execution] Create a task for Nisha to renegotiate creator deals to pay-per-verified-attendee, due 2025-03-10, high priority.
*as of 2025-03-01 · gemini-3.1-flash-lite · 24.8s · tools: get_assumptions, propose_action, get_campaign_metrics, propose_action, propose_action · figures checked: 6, self-corrections: 0*

> I have proposed a high-priority task for Nisha Rao (T05) to renegotiate creator deals to a pay-per-verified-attendee model by 2025-03-10.
> 
> **Evidence:** As of 2025-03-01, the Creator Partners (C03) campaign is flagged as **STOP** due to:
> *   **Cost per high-intent person:** ₹334 (threshold: ₹300)
> *   **Opt-out rate:** 7.1% (threshold: 6.0%)
> *   **Drop rate (cancelled + waitlisted):** 12.6% (threshold: 10.0%)
> 
> Please confirm this action on the card below.

**Proposed actions:** create_task {"due_date":"2025-03-10","title":"Renegotiate creator deals to pay-per-verified-attendee","evidence":"As of 2025-03-01, Creator Partners (C03) is flagged as STOP: cost per high-intent person is ₹334 (threshold ₹300), opt-out rate is 7.1% (threshold 6.0%), and drop rate is 12.6% (threshold 10.0%).","priority":"high","owner_id":"T05","description":"Renegotiate existing creator contracts to a pay-per-verified-attendee model to improve cost efficiency."}

---

### ✅ 19. [Execution] Mark the 'Refresh organic landing page FAQ' task as done.
*as of 2025-04-20 · gemini-3.1-flash-lite · 5.7s · tools: list_tasks, propose_action · figures checked: 0, self-corrections: 0*

> I have proposed marking the task "Refresh organic landing page FAQ" (ID 9) as done. Please confirm this change on the card below.

**Proposed actions:** update_task {"status":"done","task_id":9}

---

### ✅ 20. [Follow-up] How did Campus Ambassadors perform?
*as of 2025-04-20 · gemini-3.1-flash-lite · 4.2s · tools: get_campaign_metrics · figures checked: 9, self-corrections: 0*

> **Fact:** The Campus Ambassadors (C01) campaign is performing strongly with a **SCALE** verdict. It has successfully converted 390 verified visitors from 520 registrants (a 75.0% show rate).
> 
> Key performance metrics as of 2025-04-20:
> *   **Efficiency:** The campaign achieved a high-intent share of 63.3% (well above the 55.0% threshold) at a cost of ₹111 per high-intent person.
> *   **Cost:** The cost per visitor is ₹107.7, which is efficient compared to the portfolio average.
> *   **Conversion:** It maintained a strong lead-to-registrant conversion rate of 86.7% and a low drop rate (cancelled + waitlisted) of 6.9%.
> 
> **Inference:** This campaign is one of the most effective channels, justifying its "SCALE" status. It is delivering high-quality, high-intent attendees at a sustainable cost.
> 
> Evidence: Campaign scorecard as of 2025-04-20.

**Follow-up:** And compared with College Partnerships, which one is cheaper per visitor?

> **Fact:** College Partnerships (C04) is the more cost-efficient campaign, with a cost per visitor of **₹80.5**, compared to **₹107.7** for Campus Ambassadors (C01).
> 
> | Campaign | Cost per Visitor |
> | :--- | :--- |
> | College Partnerships (C04) | ₹80.5 |
> | Campus Ambassadors (C01) | ₹107.7 |
> 
> **Inference:** While both campaigns are performing well (both have a "SCALE" verdict), College Partnerships is currently delivering visitors at a lower cost and with a higher show rate (85.6% vs 75.0%).
> 
> Evidence: Campaign scorecard as of 2025-04-20.

---

### ✅ 21. [Changed data] What is Student Referrals' cost per verified visitor now, and is it still a channel to scale?
*as of 2025-04-20 · gemini-3.1-flash-lite · 3.9s · tools: get_campaign_metrics · figures checked: 3, self-corrections: 0*

**Data changed before asking:** `insert into src_campaign_daily (campaign_name, activity_date, marketing_spend_inr, activity_id, campaign_id, platform) values ('Student Referrals','2025-04-01',50000,'EVAL-C05-0401','C05','manual test')`

> Student Referrals (C05) is currently **not a channel to scale**; it is marked as **FIX** because its cost per verified visitor is **₹251**, which exceeds the target threshold of ₹150.
> 
> While the campaign has a strong high-intent share (72.0%), the high cost per visitor is the primary blocker.
> 
> Evidence: Campaign scorecard as of 2025-04-20.

---

### ❌ 22. [Changed data] Did we hit the visitor goal?
*as of 2025-04-20 · no model · 2.3s · tools: get_overview · figures checked: 0, self-corrections: 0*

**Data changed before asking:** `insert into src_targets (effective_at, identified_external_people_goal, registration_goal, unique_external_visitors_goal, marketing_budget_inr, target_version) values ('2025-04-01T09:00:00', 3800, 3400, 2500, 320000, 'Eval stretch plan')`

> ERROR: The AI model could not be reached: {"error":{"code":429,"message":"You exceeded your current quota, please check your plan and billing details. For more information on this error, head to: https://aistudio.google.com/docs/rate-limits. To monitor your current usage, head to: https://ai.dev/rate-limit. \n* Quota exceeded for metric: ge

**Failed checks:** no answer (The AI model could not be reached: {"error":{"code":429,"message":"You exceeded your current quota, please check your plan and billing details. For more information on this error, head to: https://aistudio.google.com/docs/rate-limits. To monitor your current usage, head to: https://ai.dev/rate-limit. \n* Quota exceeded for metric: ge); missing /2,?500/; missing /no|miss|short|below|not/i
