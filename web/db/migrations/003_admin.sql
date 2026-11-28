-- =============================================================================
-- 003_admin.sql — reset helpers and the read-only analyst role for the copilot
-- =============================================================================

-- Restore every src_* table from its pristine orig_* copy.
create or replace function fn_reset_source_data() returns void
language plpgsql as $$
declare
  t text;
begin
  foreach t in array array['event','targets','campaigns','campaign_daily','people',
                           'lead_interactions','registrations','registration_history','checkins']
  loop
    execute format('delete from src_%s', t);
    execute format('insert into src_%1$s overriding system value select * from orig_%1$s', t);
    execute format(
      'select setval(pg_get_serial_sequence(''src_%1$s'',''row_id''), greatest((select coalesce(max(row_id),0) from src_%1$s), 1))', t);
  end loop;
end $$;

-- Read-only role used by the copilot's free-form SQL tool. It can read the
-- cleaned views and call the metric functions — nothing else.
do $$
begin
  if not exists (select 1 from pg_roles where rolname = 'growth_analyst_ro') then
    create role growth_analyst_ro nologin;
  end if;
end $$;

grant usage on schema public to growth_analyst_ro;
grant select on v_event, v_campaign_daily, v_people, v_lead_interactions, v_registrations,
                v_registration_history, v_checkins, v_campaigns,
                src_targets, tasks, initiatives, assumptions, campaign_ops, team_members, audit_log
   to growth_analyst_ro;

-- Allow the app's login role to SET ROLE into the analyst role.
-- (PG16+ needs "WITH SET TRUE"; older versions use plain membership.)
do $$
begin
  begin
    execute 'grant growth_analyst_ro to current_user with set true, inherit false';
  exception when others then
    begin
      execute 'grant growth_analyst_ro to current_user';
    exception when others then
      raise notice 'could not grant growth_analyst_ro membership: %', sqlerrm;
    end;
  end;
end $$;
