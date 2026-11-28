-- =============================================================================
-- app_seed.sql — demo state for the Growth Center (NOT source data).
-- Everything here is a plan, an assumption or a decision rule and is labelled
-- as such in the UI and to the copilot. Re-running this file restores the demo.
-- =============================================================================
delete from pending_actions;
delete from tasks;
delete from initiatives;
delete from campaign_ops;
delete from assumptions;
delete from team_members;

-- Team dictionary: IDs and names come from the source data; roles are inferred
-- from which campaigns each person owns (T01/T02 appear in the sponsor pack).
insert into team_members (owner_id, name, role) values
  ('T01', 'Riya Kapoor',  'Sponsorship lead'),
  ('T02', 'Kabir Shah',   'Sponsorship outreach'),
  ('T03', 'Meera Iyer',   'Campus programmes — Ambassadors & College Partnerships'),
  ('T04', 'Arjun Verma',  'Digital acquisition — Paid Social & Organic Search'),
  ('T05', 'Nisha Rao',    'Creators & Community'),
  ('T06', 'Dev Malhotra', 'Referral programme');

-- Per-campaign budget allocation. SIMULATED: the source has only a total budget.
-- Sums to INR 2,90,000 against the INR 3,00,000 revised budget (10k reserve).
insert into campaign_ops (campaign_id, status, budget_allocation_inr, notes) values
  ('C01', 'active', 45000, 'Allocation is a simulated plan value, not source data'),
  ('C02', 'active', 90000, 'Allocation is a simulated plan value, not source data'),
  ('C03', 'active', 60000, 'Allocation is a simulated plan value, not source data'),
  ('C04', 'active', 35000, 'Allocation is a simulated plan value, not source data'),
  ('C05', 'active', 25000, 'Allocation is a simulated plan value, not source data'),
  ('C06', 'active', 15000, 'Allocation is a simulated plan value, not source data'),
  ('C07', 'active', 20000, 'Allocation is a simulated plan value, not source data');

-- Planning assumptions and decision thresholds (editable on the Settings page).
-- The rule_* thresholds were backtested on 2025 (analysis/backtest_rules.py).
insert into assumptions (key, value, label, unit, rationale) values
  ('show_rate_confirmed', 0.75, 'Expected show rate of confirmed registrants (pre-event projection)', 'ratio',
   'Planning assumption. Free events see ~28% median no-show (PheedLoop); we plan for 25%. Replaced by observed check-ins once the event starts.'),
  ('walk_ins_expected', 100, 'Expected walk-in visitors (no registration)', 'people',
   'Planning assumption for unregistered on-the-day visitors (2025 had ~6% walk-ins).'),
  ('pace_window_days', 14, 'Trailing window for run-rate projections', 'days',
   'Projections extend the average daily new registrants / spend over this window to the event start.'),
  ('rule_min_sample_registrants', 100, 'No verdict before a campaign has this many registrants', 'people',
   'Referrals looked worst in week 4 of 2025 and ended best — small samples mislead.'),
  ('rule_min_high_intent_share', 0.35, 'FLAG when high-intent share of identified people is below', 'ratio',
   'High intent = downloaded the brochure or asked a question. Paid Social sat at 22–25% in 2025; good channels 60–84%.'),
  ('rule_scale_high_intent_share', 0.55, 'SCALE needs high-intent share of at least', 'ratio',
   'Every channel that ended below INR 110/visitor in 2025 was above this by mid-campaign.'),
  ('rule_max_cost_per_high_intent', 300, 'FLAG when spend per high-intent person is above', 'INR',
   'Paid Social and Creators were INR 340–355 by 28 Feb 2025; good channels INR 65–130.'),
  ('rule_scale_cost_per_high_intent', 150, 'SCALE needs spend per high-intent person at most', 'INR',
   'Leaves headroom over the best 2025 channels.'),
  ('rule_max_optout_rate', 0.06, 'FLAG when opt-outs exceed this share of identified people', 'ratio',
   'Over-contacting / poor audience fit. Paid Social reached 9.4% in 2025.'),
  ('rule_max_drop_rate', 0.10, 'FLAG when cancelled + waitlisted exceed this share of registrants', 'ratio',
   'Registrants who will not become visitors. Paid Social and Creators were ~13–14% in 2025.'),
  ('rule_min_show_rate', 0.65, 'Post-event FLAG when registrant → visitor rate is below', 'ratio',
   'Observed only after the event; 2025 portfolio was 69%.'),
  ('rule_max_cost_per_visitor', 150, 'Post-event FLAG when cost per verified visitor is above', 'INR',
   '2025 blended cost per visitor was INR 134.'),
  ('sim_diminishing_returns', 0.30, 'Reallocation simulator: extra spend costs this much more per visitor', 'ratio',
   'Assumption: scaling a channel raises its marginal cost by 30% over its average cost.');

-- The five ranked bets for the Hyderabad edition (see analysis/growth_model.py).
-- expected_visitors = base-case contribution; *_stretch = stretch case.
insert into initiatives (rank, name, concept, why_it_works, linked_campaign_ids, owner_id, bet, status,
  confidence, expected_visitors, expected_visitors_stretch, budget_inr, start_date, end_date, kpis,
  scale_rule, change_rule, stop_rule, test_plan, risks, dependencies, evidence) values
 (1, 'Campus Captains',
  'One programme that signs partner colleges (student council / club MOUs) and staffs each with 2 student captains who drive registrations and group attendance on campus.',
  'Peer channels were the best 2025 performers: Ambassadors + College Partnerships = 775 visitors at ~INR 94/visitor with an 80% registrant→visitor rate. Hyderabad, Rangareddi and Medchal hold 107 engineering colleges, so density makes this scalable.',
  '{C01,C04}', 'T03', 'double_down', 'testing', 0.9, 1438, 2996, 133764, '2026-12-07', '2027-03-06',
  'Registrants per partner college vs plan pace; high-intent share; cost per high-intent person; captain activity',
  'Week 3 pilot (5 colleges) ≥ 1.2× plan pace and high-intent ≥ 55% → sign the next 25 colleges',
  '0.7–1.2× plan pace → swap inactive captains, add a competition hook (I3) on that campus',
  '< 0.7× plan pace after 3 weeks → cap at 15 colleges and move budget to I2/I3',
  'Pilot 5 colleges for 3 weeks; compare registrants/college against the 2025-derived pace curve.',
  'Colleges sign but do not activate; exam calendars; captain churn; overlap with I3 on the same campuses.',
  'Feeds I2 (referrals need primary registrants).',
  'FACT-2025: C01 520 reg / 390 visitors / INR 42k; C04 450 reg / 385 visitors / INR 31k.'),
 (2, 'Squad Pass referrals',
  'Every registrant gets a squad link; squads of 4+ unlock fast-lane entry and merch. Rewards pay out only on verified check-in.',
  'Referrals were the cheapest 2025 channel (INR 69/visitor, 79% show) and people who come with friends show up. Paying on check-in removes fake sign-ups.',
  '{C05}', 'T06', 'double_down', 'proposed', 0.8, 381, 1010, 26657, '2026-12-21', '2027-03-06',
  'Referral coefficient k (referred / primary registrants); invite rate; squad size; reward cost per verified visitor',
  'k ≥ 0.18 by week 5 → add a higher reward tier',
  'k 0.10–0.18 → change reward to group perks; push invite at the confirmation moment',
  'k < 0.10 by week 6 → stop paid rewards, keep the organic share link',
  'Launch once I1 has 300+ registrants; A/B the reward (merch vs fast lane) on alternate weeks.',
  'Reward gaming; slow ramp (2025 referrals looked worst in week 4).',
  'Depends on I1 volume.',
  'FACT-2025: C05 350 reg / 275 visitors / INR 19k; referral k = 0.16.'),
 (3, 'Compete-to-Come',
  'Inter-college competitions (hackathon, battle of bands, dance-offs) run through clubs and student communities; teams register as groups and bring supporters.',
  'Community Groups had an 82.5% registrant→visitor rate in 2025; competitors must turn up to compete, which makes attendance structural rather than hoped-for.',
  '{C07}', 'T05', 'test', 'proposed', 0.6, 412, 825, 37500, '2026-12-14', '2027-03-06',
  'Registrants per competition; share of entrants from non-partner colleges (incrementality); entrant show rate',
  '≥ 20 registrants per competition and ≥ 30% from non-partner colleges → add formats',
  '10–20 per competition → merge formats, change prizes',
  '< 10 per competition after 3 weeks → drop the format',
  'Open 10 formats; keep the top half by registrants after 3 weeks.',
  'Cannibalises I1 on the same campuses; organiser bandwidth.',
  'Shares venue capacity planning with I4.',
  'FACT-2025: C07 200 reg / 165 visitors / INR 16k.'),
 (4, 'Show-Up Engine',
  'No waitlist dead-ends (capacity buffer + automatic release), WhatsApp confirm-or-release 7 and 2 days before, and shuttles from the three college clusters.',
  'In 2025, 117 registrants (4.2%) were stuck waitlisted or unconfirmed at the gate and none attended. Email nurture showed zero lift (68.7% vs 69.0%), so we test a different channel with a holdout.',
  '{}', 'T04', 'test', 'proposed', 0.6, 137, 495, 20000, '2027-02-01', '2027-03-06',
  'Registrant→visitor rate; re-confirmation rate at T-7; waitlisted count at T-3; reminder opt-outs',
  'Reminder group re-confirms ≥ 5 pts above the 20% holdout → roll out to everyone',
  '2–5 pts → change timing/copy',
  '< 2 pts → stop reminders, keep the waitlist/capacity fixes',
  '20% random holdout on reminders — the only person-level causal test in the plan.',
  'Message fatigue and opt-outs; shuttle under-use.',
  'Needs confirmed registrant base from I1–I3.',
  'FACT-2025: 88 waitlisted + 29 unconfirmed at event start → 0 attended; nurture email no lift.'),
 (5, 'Intent-gated paid retargeting',
  'Paid social only retargets identified-but-unregistered people and lookalikes of high-intent registrants; spend capped at INR 40k and auto-paused by the rules.',
  'Broad paid social looked fine on cost per registrant but had a 50% show rate (INR 274/visitor). Retargeting known leads targets the 700 people who showed interest and never registered.',
  '{C02}', 'T04', 'test', 'proposed', 0.4, 200, 200, 40000, '2027-01-04', '2027-03-06',
  'High-intent share; cost per high-intent person; opt-out rate; drop rate',
  'High-intent ≥ 55% and cost/high-intent ≤ INR 150 → raise cap to INR 60k',
  'One flag → change audience/creative within a week',
  'Two flags after ≥ 100 registrants → stop (backtest: would have stopped 2025 Paid Social on 23 Feb)',
  'INR 15k first tranche; release the rest only if no flags at the 100-registrant mark.',
  'Low-intent sign-ups who never show; ad fatigue.',
  'Uses the identified-not-registered pool created by I1–I3.',
  'FACT-2025: C02 680 reg / 340 visitors / INR 93k; 280 of its leads never registered.');

-- Seed action items (dated within the 2025 campaign so they line up with the data).
insert into tasks (title, description, campaign_id, initiative_id, owner_id, due_date, status, priority, source, evidence) values
  ('Cap Paid Social broad audiences at INR 15k/week', 'Shift Paid Social to retargeting only until high-intent share recovers above 35%.', 'C02', (select id from initiatives where rank = 5), 'T04', '2025-02-24', 'done', 'high', 'seed', 'High-intent share 24% and opt-outs 6.8% as of 28 Feb.'),
  ('Recruit captains for 5 more partner colleges', 'Prioritise engineering colleges on the Ghatkesar and Medchal corridors.', 'C04', (select id from initiatives where rank = 1), 'T03', '2025-03-07', 'in_progress', 'high', 'seed', null),
  ('Launch squad reward tier (4+ friends)', 'Fast-lane entry for squads of 4+, paid on verified check-in only.', 'C05', (select id from initiatives where rank = 2), 'T06', '2025-03-10', 'todo', 'medium', 'seed', null),
  ('Renegotiate creator deals to pay-per-verified-attendee', 'Flat fees produced INR 337 per visitor. Move remaining creators to a per-check-in rate or end them.', 'C03', null, 'T05', '2025-03-05', 'todo', 'high', 'seed', null),
  ('Publish 6 inter-college competition formats', 'Hackathon, battle of bands, dance-off, quiz, design sprint, debate.', 'C07', (select id from initiatives where rank = 3), 'T05', '2025-02-28', 'done', 'medium', 'seed', null),
  ('Clear the waitlist before event week', 'Release or confirm every waitlisted registrant by T-3 days; no one should arrive to a waitlist.', null, (select id from initiatives where rank = 4), 'T04', '2025-04-09', 'todo', 'high', 'seed', '88 waitlisted registrants in the data as of 11 Apr.'),
  ('Set up WhatsApp confirm-or-release with 20% holdout', 'T-7 and T-2 messages; holdout group gets none so the lift is measurable.', null, (select id from initiatives where rank = 4), 'T04', '2025-04-04', 'todo', 'medium', 'seed', null),
  ('Book 6 scan lanes and 2 manual desks per gate', 'Day-1 18:00 peak drove 400 admissions/hour in 2025.', null, null, 'T03', '2025-04-05', 'todo', 'medium', 'seed', null),
  ('Refresh organic landing page FAQ', 'Answer the top submitted questions on the landing page.', 'C06', null, 'T04', '2025-03-15', 'blocked', 'low', 'seed', null);
