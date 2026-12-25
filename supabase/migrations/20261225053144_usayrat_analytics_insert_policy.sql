-- Combine the two permissive INSERT checks, which PostgreSQL already evaluates
-- with OR. Preserve each expression exactly, including any deployment-specific
-- validation, and abort if either rule has a different scope.
do $policy$
declare
  original_rule text;
  activity_rule text;
begin
  perform set_config('lock_timeout', '4s', true);
  select max(with_check) filter (where policyname = 'directory_analytics_insert_only'),
         max(with_check) filter (where policyname = 'usayrat_visible_activity')
    into original_rule, activity_rule
  from pg_catalog.pg_policies
  where schemaname = 'public' and tablename = 'directory_analytics_events'
    and cmd = 'INSERT' and permissive = 'PERMISSIVE'
    and roles = array['anon','authenticated']::name[];
  if original_rule is null or activity_rule is null then
    raise exception 'Directory insert policies require review';
  end if;
  execute format(
    'alter policy directory_analytics_insert_only on public.directory_analytics_events with check ((%s) or (%s))',
    original_rule, activity_rule
  );
  drop policy usayrat_visible_activity on public.directory_analytics_events;
end;
$policy$;
