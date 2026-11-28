-- =============================================================================
-- 005_initiatives.sql — richer initiative records (strategy bets) + helpers
-- =============================================================================
alter table initiatives add column if not exists linked_campaign_ids text[] not null default '{}';
alter table initiatives add column if not exists confidence numeric;
alter table initiatives add column if not exists expected_visitors_stretch integer;
alter table initiatives add column if not exists test_plan text;
alter table initiatives add column if not exists risks text;
alter table initiatives add column if not exists dependencies text;
alter table initiatives add column if not exists evidence text;
alter table initiatives drop column if exists linked_campaign_id;
alter table initiatives drop column if exists reach_score;
alter table initiatives drop column if exists impact_score;
alter table initiatives drop column if exists confidence_score;
alter table initiatives drop column if exists effort_score;
