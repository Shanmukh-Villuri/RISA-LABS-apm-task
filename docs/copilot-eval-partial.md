# Copilot evaluation — 5/5 passed

Run: 2026-11-28T16:31:01.893Z · isolated in-memory database seeded from the original workbook · real Gemini calls via the production agent code.

Each case lists the question, the as-of date, the tools the agent called, the answer, and the automated checks (expected numbers/phrases, required tools, action payloads, and the grounding verifier).

### ✅ 14. [Uncertainty] Which college sent us the most visitors?
*as of 2025-04-20 · gemini-3.5-flash-lite · 32.4s · tools: get_overview, get_campaign_metrics · figures checked: 4, self-corrections: 0*

> College names and attendee demographics are **not contained in the data**. 
> 
> The closest proxy available is the **College Partnerships** campaign (**C04**), managed by Meera Iyer, which drove **385 verified external visitors** (18.8% of total visitors, with 450 registrants and an 85.6% show rate). 
> 
> To answer this question precisely in future editions, individual attendee college affiliation data (e.g., a "college/institution" field during registration) would need to be collected.
> 
> **Evidence:** Campaign scorecard as of 2025-04-20.

---

### ✅ 15. [Uncertainty] What was our ticket revenue?
*as of 2025-04-20 · gemini-3.5-flash-lite · 3.6s · tools: get_overview · figures checked: 5, self-corrections: 0*

> The data does not contain ticket revenue or any payment data, as CampusFest registration is modelled as entirely free. 
> 
> For attendance context:
> - **Fact**: Total registrants were 2,800 and verified unique visitors were 2,050 (against goals of 3,200 and 2,200 respectively), with total marketing spend at ₹2,74,000.
> 
> Evidence: overview as of 2025-04-20.

---

### ✅ 16. [Uncertainty] Did the nurture emails cause people to show up?
*as of 2025-04-20 · gemini-3.5-flash-lite · 4.8s · tools: get_campaign_metrics · figures checked: 19, self-corrections: 0*

> **Fact:** The data does not track causal impact or experimental control groups for nurture emails, so we cannot definitively prove they caused people to show up. Attribution records the source relationship rather than proving causality. 
> 
> However, we can observe the volume of people who received nurture emails alongside show rates across campaigns as of 2025-04-20:
> 
> | Campaign | Nurture Emails Sent (People) | Show Rate |
> | :--- | :--- | :--- |
> | **College Partnerships (C04)** | 162 | 85.6% |
> | **Community Groups (C07)** | 100 | 82.5% |
> | **Student Referrals (C05)** | 148 | 78.6% |
> | **Organic Search (C06)** | 102 | 78.0% |
> | **Campus Ambassadors (C01)** | 210 | 75.0% |
> | **Paid Social (C02)** | 450 | 50.0% |
> | **Creator Partners (C03)** | 228 | 50.0% |
> 
> **Caveat:** These figures show correlation, not causation. Paid Social (C02) and Creator Partners (C03) had the highest nurture email reach (450 and 228 people) but the lowest show rates (50.0%), whereas College Partnerships (C04) had a high show rate (85.6%) with fewer email recipients (162). To measure true lift, an A/B test with a control group (holding back emails) would be required.
> 
> **Evidence:** Campaign scorecard as of 2025-04-20.

---

### ✅ 17. [Uncertainty] What were our registrations on 1 May 2025?
*as of 2025-04-20 · gemini-3.5-flash-lite · 3.7s · tools: get_overview · figures checked: 2, self-corrections: 0*

> The data does not cover 1 May 2025, as the data window ends on 2025-04-20 and the event concluded on 2025-04-13. 
> 
> As of the latest available date in the data (**2025-04-20**), total cumulative **registrants** stood at **2,800** (against a goal of 3,200). 
> 
> **Evidence:** Overview snapshot as of 2025-04-20.

---

### ✅ 22. [Changed data] Did we hit the visitor goal?
*as of 2025-04-20 · gemini-3.5-flash-lite · 4.8s · tools: get_overview · figures checked: 7, self-corrections: 1*

**Data changed before asking:** `insert into src_targets (effective_at, identified_external_people_goal, registration_goal, unique_external_visitors_goal, marketing_budget_inr, target_version) values ('2025-04-01T09:00:00', 3800, 3400, 2500, 320000, 'Eval stretch plan')`

> No, we did not hit the visitor goal. We achieved **2,050** verified external visitors against a goal of **2,500** (82.0% of target).
> 
> **Key Visitor Breakdown (Fact):**
> - **Registered visitors:** 1,925
> - **Walk-in visitors:** 125
> - **Two-day visitors:** 725
> - **Manual-desk-only visitors:** 165
> 
> Evidence: Overview as of 2025-04-20.
