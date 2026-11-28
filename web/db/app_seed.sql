-- =============================================================================
-- app_seed.sql — demo state for the Growth Center (NOT source data).
-- Everything here is a simulated plan / assumption and is labelled as such.
-- Re-running this file restores the demo state.
-- =============================================================================
delete from pending_actions;
delete from tasks;
delete from initiatives;
delete from campaign_ops;
delete from assumptions;
delete from team_members;

-- Team dictionary: IDs and names are from the source data; roles are inferred
-- from which campaigns each person owns (sponsor-team members from the sponsor pack).
insert into team_members (owner_id, name, role) values
  ('T01', 'Riya Kapoor',  'Sponsorship lead (sponsor dataset)'),
  ('T02', 'Kabir Shah',   'Sponsorship outreach (sponsor dataset)'),
  ('T03', 'Meera Iyer',   'Campus programmes — Ambassadors & College Partnerships'),
  ('T04', 'Arjun Verma',  'Digital acquisition — Paid Social & Organic Search'),
  ('T05', 'Nisha Rao',    'Creators & Community'),
  ('T06', 'Dev Malhotra', 'Referral programme');

-- Per-campaign budget allocation (SIMULATED: the source only has a total budget).
-- Sums to INR 2,90,000 against the INR 3,00,000 revised budget, leaving a 10k reserve.
insert into campaign_ops (campaign_id, status, budget_allocation_inr, notes) values
  ('C01', 'active', 45000, 'Simulated allocation'),
  ('C02', 'active', 90000, 'Simulated allocation'),
  ('C03', 'active', 60000, 'Simulated allocation'),
  ('C04', 'active', 35000, 'Simulated allocation'),
  ('C05', 'active', 25000, 'Simulated allocation'),
  ('C06', 'active', 15000, 'Simulated allocation'),
  ('C07', 'active', 20000, 'Simulated allocation');

-- Planning assumptions and decision thresholds (all editable in Settings).
insert into assumptions (key, value, label, unit, rationale) values
  ('show_rate_confirmed', 0.75, 'Expected show rate of confirmed registrations', 'ratio',
   'Planning assumption used for pre-event visitor projections. Free student events typically see 40–80% turnout; replace with the observed rate once check-ins exist.'),
  ('walk_ins_expected', 100, 'Expected walk-in visitors (no registration)', 'people',
   'Planning assumption for unregistered on-the-day visitors.'),
  ('pace_window_days', 14, 'Trailing window for run-rate projections', 'days',
   'Projection uses the average daily new registrants over this many days.'),
  ('rule_scale_efficiency', 1.25, 'SCALE when registrant share / spend share ≥', 'index',
   'A campaign delivering 25%+ more registrants than its share of spend earns more budget.'),
  ('rule_stop_efficiency', 0.75, 'FIX/STOP when registrant share / spend share <', 'index',
   'A campaign delivering 25%+ fewer registrants than its share of spend is flagged.'),
  ('rule_max_cost_per_registrant', 150, 'Flag when cost per registrant above', 'INR',
   'Above this, a registrant costs more than the blended plan (INR 3,00,000 / 2,000+ registrants).'),
  ('rule_max_optout_rate', 0.08, 'Flag when opt-out rate of identified people above', 'ratio',
   'Signals over-contacting or poor audience fit.'),
  ('rule_max_drop_rate', 0.10, 'Flag when cancelled+waitlisted share of registrants above', 'ratio',
   'Registrants who will not convert to visitors.'),
  ('rule_min_lead_to_registrant', 0.75, 'Flag when identified-person → registrant conversion below', 'ratio',
   'Leads not progressing to registration.'),
  ('rule_min_show_rate', 0.65, 'Post-event: flag when registrant → visitor rate below', 'ratio',
   'Registrants not turning up.'),
  ('rule_max_cost_per_visitor', 150, 'Post-event: flag when cost per visitor above', 'INR',
   'Above the blended cost per visitor we plan for.');
