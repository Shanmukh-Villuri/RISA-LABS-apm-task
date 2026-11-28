-- =============================================================================
-- 004_security.sql — the app talks to Postgres only from the server.
-- Close Supabase's auto-generated REST API (anon/authenticated roles) so the
-- publishable key cannot read or modify any table, view or function.
-- No-op on plain Postgres / PGlite where those roles do not exist.
-- =============================================================================
do $$
declare
  r record;
begin
  for r in select tablename from pg_tables where schemaname = 'public' loop
    execute format('alter table public.%I enable row level security', r.tablename);
  end loop;

  if exists (select 1 from pg_roles where rolname = 'anon') then
    execute 'revoke all on all tables in schema public from anon, authenticated';
    execute 'revoke all on all sequences in schema public from anon, authenticated';
    execute 'revoke execute on all functions in schema public from anon, authenticated';
    execute 'alter default privileges in schema public revoke all on tables from anon, authenticated';
    execute 'alter default privileges in schema public revoke execute on functions from anon, authenticated';
  end if;
end $$;

-- Views run with their owner's rights; make them respect the caller (PG15+).
do $$
declare
  v record;
begin
  for v in select viewname from pg_views where schemaname = 'public' and viewname like 'v\_%' loop
    begin
      execute format('alter view public.%I set (security_invoker = true)', v.viewname);
    exception when others then null;
    end;
  end loop;
end $$;

-- RLS is on with no policies: only the table owner (the app's server role)
-- and roles we explicitly allow can read. Give the read-only analyst role
-- (used by the copilot's SQL tool) read access through policies.
do $$
declare
  t text;
begin
  foreach t in array array['src_event','src_targets','src_campaigns','src_campaign_daily','src_people',
                           'src_lead_interactions','src_registrations','src_registration_history','src_checkins',
                           'tasks','initiatives','assumptions','campaign_ops','team_members','audit_log']
  loop
    execute format('drop policy if exists analyst_read on public.%I', t);
    execute format('create policy analyst_read on public.%I for select to growth_analyst_ro using (true)', t);
    execute format('grant select on public.%I to growth_analyst_ro', t);
  end loop;
end $$;
