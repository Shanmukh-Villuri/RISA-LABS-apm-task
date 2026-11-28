-- =============================================================================
-- 002_metrics.sql — the ONE place where every metric is defined.
-- The dashboard, the copilot tools and the Python validator all rely on these.
-- =============================================================================
-- Conventions (from the source "Read me"):
--  * A selected date D means END of day D in IST  ->  include rows with
--    timestamp < D + 1 day  (cutoff), and dates <= D.
--  * Exact repeated source IDs are import retries -> count once (DISTINCT ON).
--  * Histories are full-state versions -> take the latest version <= cutoff.
--  * Attendee goals apply to DISTINCT EXTERNAL people. internal/staff/test
--    records never count. A visitor needs result=admitted AND verification=verified.
--  * Attribution = the campaign recorded on the source record
--    (registration.campaign_id for registrants, the person's first verified
--    admission check-in campaign_id for visitors; empty = unattributed walk-in).
-- =============================================================================

-- ---------- de-duplicated views ------------------------------------------------
create or replace view v_event as
  select * from src_event order by row_id limit 1;

create or replace view v_campaign_daily as
  select distinct on (activity_id) * from src_campaign_daily order by activity_id, row_id;

create or replace view v_people as
  select distinct on (person_id) * from src_people order by person_id, row_id;

create or replace view v_lead_interactions as
  select distinct on (interaction_id) * from src_lead_interactions order by interaction_id, row_id;

create or replace view v_registrations as
  select distinct on (registration_id) * from src_registrations order by registration_id, row_id;

create or replace view v_registration_history as
  select distinct on (history_id) * from src_registration_history order by history_id, row_id;

create or replace view v_checkins as
  select distinct on (event_id) * from src_checkins order by event_id, row_id;

create or replace view v_campaigns as
  select distinct on (c.campaign_id)
         c.campaign_id, c.campaign_name, c.channel, c.target_audience, c.objective,
         c.owner_id, coalesce(t.name, c.owner_name) as owner_name,
         c.created_at, c.planned_start_at, c.planned_end_at,
         coalesce(o.status, 'active') as status, o.budget_allocation_inr, o.notes
    from src_campaigns c
    left join campaign_ops o on o.campaign_id = c.campaign_id
    left join team_members t on t.owner_id = c.owner_id
   order by c.campaign_id, c.row_id;

-- ---------- helpers ------------------------------------------------------------
create or replace function fn_cutoff(p_date date) returns timestamp
language sql immutable as $$ select (p_date + 1)::timestamp $$;

-- Target plan in force at end of p_date (latest version effective before cutoff).
create or replace function fn_targets_asof(p_date date)
returns table (target_version text, effective_at timestamp,
               identified_external_people_goal integer, registration_goal integer,
               unique_external_visitors_goal integer, marketing_budget_inr bigint)
language sql stable set enable_nestloop = off as $$
  select t.target_version, t.effective_at, t.identified_external_people_goal,
         t.registration_goal, t.unique_external_visitors_goal, t.marketing_budget_inr
    from src_targets t
   where t.effective_at < fn_cutoff(p_date)
   order by t.effective_at desc, t.row_id desc
   limit 1
$$;

-- External people known by the cutoff.
create or replace function fn_external_people_asof(p_date date)
returns table (person_id text, first_seen_at timestamp, first_touch_source text, first_campaign_id text)
language sql stable set enable_nestloop = off as $$
  select p.person_id, p.first_seen_at, p.first_touch_source, p.first_campaign_id
    from v_people p
   where p.person_type = 'external' and p.first_seen_at < fn_cutoff(p_date)
$$;

-- Every registration of an external person that exists by the cutoff, with the
-- latest status version known by the cutoff (no version yet => 'interested').
create or replace function fn_registrations_asof(p_date date)
returns table (registration_id text, person_id text, campaign_id text,
               registered_at timestamp, status text, status_at timestamp)
language sql stable set enable_nestloop = off as $$
  with st as (
    select distinct on (h.registration_id) h.registration_id, h.status, h.effective_at
      from v_registration_history h
     where h.effective_at < fn_cutoff(p_date)
     order by h.registration_id, h.effective_at desc, h.history_id desc
  )
  select r.registration_id, r.person_id, r.campaign_id, r.registered_at,
         coalesce(st.status, 'interested'), st.effective_at
    from v_registrations r
    join v_people p on p.person_id = r.person_id and p.person_type = 'external'
    left join st on st.registration_id = r.registration_id
   where r.registered_at < fn_cutoff(p_date)
$$;

-- Distinct verified external visitors by the cutoff (one row per person).
create or replace function fn_visitors_asof(p_date date)
returns table (person_id text, first_admitted_at timestamp, campaign_id text,
               registration_id text, is_walk_in boolean, days_attended integer,
               admissions integer, manual_only boolean)
language sql stable set enable_nestloop = off as $$
  with adm as (
    select c.* from v_checkins c
      join v_people p on p.person_id = c.person_id and p.person_type = 'external'
     where c.result = 'admitted' and c.verification = 'verified'
       and c.occurred_at < fn_cutoff(p_date)
  ), agg as (
    select person_id, count(distinct occurred_at::date)::int days, count(*)::int n,
           bool_and(source = 'manual') manual_only
      from adm group by person_id
  ), firsts as (
    select distinct on (person_id) person_id, occurred_at, campaign_id, registration_id
      from adm order by person_id, occurred_at, event_id
  )
  select f.person_id, f.occurred_at, nullif(f.campaign_id, ''), nullif(f.registration_id, ''),
         (f.registration_id is null or f.registration_id = '') as is_walk_in,
         a.days, a.n, a.manual_only
    from firsts f join agg a on a.person_id = f.person_id
$$;

-- ---------- campaign-level metrics -------------------------------------------
-- One row per campaign plus one row with campaign_id NULL = unattributed
-- (walk-ins / people with no campaign). Raw counts only; ratios live in the app
-- layer (src/lib/metrics.ts) so that every ratio has a single definition.
create or replace function fn_campaign_metrics(p_date date)
returns table (
  campaign_id text, campaign_name text, channel text, owner_id text, owner_name text,
  status text, budget_allocation_inr bigint,
  spend_inr bigint, impressions bigint, clicks bigint, reported_reach_sum bigint,
  landing_page_sessions bigint, anon_registration_starts bigint, active_days bigint,
  identified_people bigint, identified_reg_starters bigint, high_intent_people bigint,
  nurture_sent bigint, nurture_opened bigint, nurture_clicked bigint, opted_out bigint,
  registrants bigint, confirmed bigint, cancelled bigint, waitlisted bigint, interested_only bigint,
  visitors bigint, registered_visitors bigint
)
language sql stable set enable_nestloop = off as $$
  with keys as (
    select campaign_id from v_campaigns
    union all select null::text
  ),
  daily as (
    select d.campaign_id,
           sum(d.marketing_spend_inr)::bigint spend, sum(d.impressions)::bigint impr,
           sum(d.clicks)::bigint clicks, sum(d.reported_reach)::bigint reach,
           sum(d.landing_page_sessions)::bigint lps, sum(d.registration_starts)::bigint rs,
           count(*) filter (where d.impressions > 0 or d.clicks > 0 or d.marketing_spend_inr > 0)::bigint days
      from v_campaign_daily d where d.activity_date <= p_date group by d.campaign_id
  ),
  ppl as (
    select nullif(first_campaign_id, '') campaign_id, count(*)::bigint n
      from fn_external_people_asof(p_date) group by 1
  ),
  li as (
    select nullif(i.campaign_id, '') campaign_id,
           count(distinct i.person_id) filter (where i.event_type = 'registration_start')::bigint rs_people,
           count(distinct i.person_id) filter (where i.event_type in ('brochure_download','event_question_submitted'))::bigint hi,
           count(distinct i.person_id) filter (where i.event_type = 'nurture_email_sent')::bigint ns,
           count(distinct i.person_id) filter (where i.event_type = 'nurture_email_opened')::bigint no,
           count(distinct i.person_id) filter (where i.event_type = 'nurture_email_clicked')::bigint nc,
           count(distinct i.person_id) filter (where i.event_type = 'opted_out')::bigint oo
      from v_lead_interactions i
      join v_people p on p.person_id = i.person_id and p.person_type = 'external'
     where i.occurred_at < fn_cutoff(p_date)
     group by 1
  ),
  reg as (
    select nullif(campaign_id, '') campaign_id,
           count(distinct person_id)::bigint n,
           count(distinct person_id) filter (where status = 'confirmed')::bigint conf,
           count(distinct person_id) filter (where status = 'cancelled')::bigint canc,
           count(distinct person_id) filter (where status = 'waitlisted')::bigint wait,
           count(distinct person_id) filter (where status = 'interested')::bigint intr
      from fn_registrations_asof(p_date) group by 1
  ),
  vis as (
    select campaign_id, count(*)::bigint n,
           count(*) filter (where not is_walk_in)::bigint reg_n
      from fn_visitors_asof(p_date) group by 1
  )
  select k.campaign_id, c.campaign_name, c.channel, c.owner_id, c.owner_name,
         c.status, c.budget_allocation_inr,
         coalesce(daily.spend,0), coalesce(daily.impr,0), coalesce(daily.clicks,0), coalesce(daily.reach,0),
         coalesce(daily.lps,0), coalesce(daily.rs,0), coalesce(daily.days,0),
         coalesce(ppl.n,0), coalesce(li.rs_people,0), coalesce(li.hi,0),
         coalesce(li.ns,0), coalesce(li.no,0), coalesce(li.nc,0), coalesce(li.oo,0),
         coalesce(reg.n,0), coalesce(reg.conf,0), coalesce(reg.canc,0), coalesce(reg.wait,0), coalesce(reg.intr,0),
         coalesce(vis.n,0), coalesce(vis.reg_n,0)
    from keys k
    left join v_campaigns c on c.campaign_id = k.campaign_id
    left join daily on daily.campaign_id is not distinct from k.campaign_id
    left join ppl   on ppl.campaign_id   is not distinct from k.campaign_id
    left join li    on li.campaign_id    is not distinct from k.campaign_id
    left join reg   on reg.campaign_id   is not distinct from k.campaign_id
    left join vis   on vis.campaign_id   is not distinct from k.campaign_id
   order by k.campaign_id nulls last
$$;

-- ---------- overall funnel (true distinct counts, not sums of campaigns) -----
create or replace function fn_funnel_totals(p_date date)
returns table (
  spend_inr bigint, impressions bigint, clicks bigint, reported_reach_sum bigint,
  landing_page_sessions bigint, anon_registration_starts bigint,
  identified_people bigint, identified_reg_starters bigint, high_intent_people bigint,
  registrants bigint, confirmed bigint, cancelled bigint, waitlisted bigint, interested_only bigint,
  visitors bigint, registered_visitors bigint, walk_in_visitors bigint,
  two_day_visitors bigint, manual_only_visitors bigint
)
language sql stable set enable_nestloop = off as $$
  with d as (
    select coalesce(sum(marketing_spend_inr),0)::bigint spend, coalesce(sum(impressions),0)::bigint impr,
           coalesce(sum(clicks),0)::bigint clicks, coalesce(sum(reported_reach),0)::bigint reach,
           coalesce(sum(landing_page_sessions),0)::bigint lps, coalesce(sum(registration_starts),0)::bigint rs
      from v_campaign_daily where activity_date <= p_date
  ), li as (
    select count(distinct i.person_id) filter (where i.event_type = 'registration_start')::bigint rs_people,
           count(distinct i.person_id) filter (where i.event_type in ('brochure_download','event_question_submitted'))::bigint hi
      from v_lead_interactions i
      join v_people p on p.person_id = i.person_id and p.person_type = 'external'
     where i.occurred_at < fn_cutoff(p_date)
  ), r as (
    select count(distinct person_id)::bigint n,
           count(distinct person_id) filter (where status = 'confirmed')::bigint conf,
           count(distinct person_id) filter (where status = 'cancelled')::bigint canc,
           count(distinct person_id) filter (where status = 'waitlisted')::bigint wait,
           count(distinct person_id) filter (where status = 'interested')::bigint intr
      from fn_registrations_asof(p_date)
  ), v as (
    select count(*)::bigint n, count(*) filter (where not is_walk_in)::bigint reg_n,
           count(*) filter (where is_walk_in)::bigint walk,
           count(*) filter (where days_attended >= 2)::bigint two_day,
           count(*) filter (where manual_only)::bigint manual_only
      from fn_visitors_asof(p_date)
  )
  select d.spend, d.impr, d.clicks, d.reach, d.lps, d.rs,
         (select count(*) from fn_external_people_asof(p_date))::bigint,
         li.rs_people, li.hi, r.n, r.conf, r.canc, r.wait, r.intr,
         v.n, v.reg_n, v.walk, v.two_day, v.manual_only
    from d, li, r, v
$$;

-- ---------- daily series --------------------------------------------------------
-- Per day and campaign (NULL = unattributed). confirmed_delta is the net change
-- in the number of registrations whose latest status is 'confirmed'.
create or replace function fn_daily_series(p_date date)
returns table (d date, campaign_id text, spend_inr bigint, impressions bigint, clicks bigint,
               landing_page_sessions bigint, anon_registration_starts bigint,
               new_people bigint, new_registrants bigint, confirmed_delta bigint, new_visitors bigint)
language sql stable set enable_nestloop = off as $$
  with daily as (
    select activity_date d, campaign_id, sum(marketing_spend_inr)::bigint spend, sum(impressions)::bigint impr,
           sum(clicks)::bigint clicks, sum(landing_page_sessions)::bigint lps, sum(registration_starts)::bigint rs
      from v_campaign_daily where activity_date <= p_date group by 1, 2
  ),
  ppl as (
    select first_seen_at::date d, nullif(first_campaign_id,'') campaign_id, count(*)::bigint n
      from fn_external_people_asof(p_date) group by 1, 2
  ),
  reg as (
    select registered_at::date d, nullif(campaign_id,'') campaign_id, count(distinct person_id)::bigint n
      from fn_registrations_asof(p_date) group by 1, 2
  ),
  hist as (
    select h.effective_at, h.registration_id, h.status,
           lag(h.status) over (partition by h.registration_id order by h.effective_at, h.history_id) prev
      from v_registration_history h
      join v_registrations r on r.registration_id = h.registration_id
      join v_people p on p.person_id = r.person_id and p.person_type = 'external'
     where h.effective_at < fn_cutoff(p_date)
  ),
  conf as (
    select h.effective_at::date d, nullif(r.campaign_id,'') campaign_id,
           sum(case when h.status = 'confirmed' and coalesce(h.prev,'') <> 'confirmed' then 1
                    when h.status <> 'confirmed' and h.prev = 'confirmed' then -1 else 0 end)::bigint n
      from hist h join v_registrations r on r.registration_id = h.registration_id
     group by 1, 2
  ),
  vis as (
    select first_admitted_at::date d, campaign_id, count(*)::bigint n
      from fn_visitors_asof(p_date) group by 1, 2
  ),
  keys as (
    select d, campaign_id from daily union select d, campaign_id from ppl
    union select d, campaign_id from reg union select d, campaign_id from conf
    union select d, campaign_id from vis
  )
  select k.d, k.campaign_id,
         coalesce(daily.spend,0), coalesce(daily.impr,0), coalesce(daily.clicks,0),
         coalesce(daily.lps,0), coalesce(daily.rs,0),
         coalesce(ppl.n,0), coalesce(reg.n,0), coalesce(conf.n,0), coalesce(vis.n,0)
    from keys k
    left join daily on daily.d = k.d and daily.campaign_id is not distinct from k.campaign_id
    left join ppl   on ppl.d   = k.d and ppl.campaign_id   is not distinct from k.campaign_id
    left join reg   on reg.d   = k.d and reg.campaign_id   is not distinct from k.campaign_id
    left join conf  on conf.d  = k.d and conf.campaign_id  is not distinct from k.campaign_id
    left join vis   on vis.d   = k.d and vis.campaign_id   is not distinct from k.campaign_id
   order by k.d, k.campaign_id nulls last
$$;

-- ---------- data quality / exclusions report -----------------------------------
create or replace function fn_data_quality(p_date date)
returns jsonb
language sql stable set enable_nestloop = off as $$
  select jsonb_build_object(
    'duplicate_rows_removed', jsonb_build_object(
      'campaign_daily',       (select count(*) - count(distinct activity_id) from src_campaign_daily),
      'people',               (select count(*) - count(distinct person_id) from src_people),
      'lead_interactions',    (select count(*) - count(distinct interaction_id) from src_lead_interactions),
      'registrations',        (select count(*) - count(distinct registration_id) from src_registrations),
      'registration_history', (select count(*) - count(distinct history_id) from src_registration_history),
      'checkins',             (select count(*) - count(distinct event_id) from src_checkins)),
    'non_external_people', (select jsonb_object_agg(person_type, n) from
        (select person_type, count(*) n from v_people where person_type <> 'external' and first_seen_at < fn_cutoff(p_date) group by 1) x),
    'checkin_attempts_by_outcome', (select jsonb_object_agg(k, n) from
        (select result || '/' || verification k, count(*) n from v_checkins where occurred_at < fn_cutoff(p_date) group by 1) x),
    'non_external_admissions', (select count(*) from v_checkins c join v_people p on p.person_id = c.person_id
        where p.person_type <> 'external' and c.result = 'admitted' and c.occurred_at < fn_cutoff(p_date)),
    'checkins_unknown_person', (select count(*) from v_checkins c where c.occurred_at < fn_cutoff(p_date)
        and not exists (select 1 from v_people p where p.person_id = c.person_id)),
    'repeat_admissions_same_person', (select coalesce(sum(admissions - 1),0) from fn_visitors_asof(p_date)),
    'negative_spend_rows', (select count(*) from v_campaign_daily where marketing_spend_inr < 0 and activity_date <= p_date),
    'negative_spend_total_inr', (select coalesce(sum(marketing_spend_inr),0) from v_campaign_daily where marketing_spend_inr < 0 and activity_date <= p_date),
    'registrations_without_status_history', (select count(*) from fn_registrations_asof(p_date) where status_at is null),
    'reconfirmed_after_cancel', (select count(*) from (
        select registration_id from v_registration_history where effective_at < fn_cutoff(p_date)
        group by registration_id having bool_or(status = 'cancelled') and
          (array_agg(status order by effective_at desc, history_id desc))[1] = 'confirmed') x),
    'people_sharing_a_name', (select count(*) from (select person_name from v_people group by 1 having count(*) > 1) x)
  )
$$;
