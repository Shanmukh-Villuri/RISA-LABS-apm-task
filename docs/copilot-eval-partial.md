# Copilot evaluation — 1/2 passed

Run: 2026-11-28T18:46:26.203Z · isolated in-memory database seeded from the original workbook · real Gemini calls via the production agent code.

Each case lists the question, the as-of date, the tools the agent called, the answer, and the automated checks (expected numbers/phrases, required tools, action payloads, and the grounding verifier).

### ✅ 5. [Facts] At the start of the event, how many registrants were still waitlisted, and how many of those ended up attending?
*as of 2025-04-12 · gemini-3.5-flash-lite · 11.3s · tools: get_overview, run_sql, run_sql, get_data_dictionary, run_sql, run_sql, run_sql · figures checked: 1, self-corrections: 0*

> As of the start of the event on **2025-04-12**, there were **88** registrants still waitlisted, and **0** of those waitlisted registrants ended up attending as verified visitors. 
> 
> Evidence: Portfolio overview and SQL query on `fn_registrations_asof('2025-04-12')` combined with `v_checkins` as of 2025-04-12.

---

### ❌ 21. [Changed data] What is Student Referrals' cost per verified visitor now, and is it still a channel to scale?
*as of 2025-04-20 · gemini-3.5-flash-lite · 3.9s · tools: get_campaign_metrics · figures checked: 8, self-corrections: 0*

**Data changed before asking:** `insert into src_campaign_daily (campaign_name, activity_date, marketing_spend_inr, activity_id, campaign_id, platform) values ('Student Referrals','2025-04-01',50000,'EVAL-C05-0401','C05','manual test')`

> **Student Referrals (C05)** has a cost per verified visitor of **₹251** (₹250.9) as of 2025-04-20 (**Fact**).
> 
> **Is it a channel to scale?**
> No, its current rule verdict is **FIX** (not **SCALE**) because its cost per visitor exceeds the ₹150 threshold (**Fact**). Additionally, it is experiencing a severe budget overrun, having spent **₹69,000** against an initial plan allocation of **₹25,000** (2.76× spend) (**Fact**). 
> 
> While it has a strong high-intent share (71.9%) and solid show rate (78.6%), scaling it further without addressing unit costs is not recommended until spending is reined in and cost-per-visitor efficiency improves (**Inference**).
> 
> Evidence: Campaign metrics as of 2025-04-20.

**Failed checks:** contains /₹69\b/
