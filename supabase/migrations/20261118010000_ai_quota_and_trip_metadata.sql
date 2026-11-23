alter table public.trips add column if not exists planning_metadata jsonb not null default '{}'::jsonb;

-- CURRENT_TIME is a SQL keyword, not the PL/pgSQL timestamp variable we need.
create or replace function public.consume_ai_quota()
returns boolean
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  caller uuid := auth.uid();
  request_time timestamptz := now();
  minute_hits integer;
  day_hits integer;
begin
  if caller is null then raise exception 'Authentication required'; end if;
  delete from public.ai_rate_limits where user_id = caller and window_start < request_time - interval '2 days';
  insert into public.ai_rate_limits (user_id, bucket, window_start, hits)
  values (caller, 'minute', date_trunc('minute', request_time), 1)
  on conflict (user_id, bucket, window_start) do update set hits = ai_rate_limits.hits + 1
  returning hits into minute_hits;
  insert into public.ai_rate_limits (user_id, bucket, window_start, hits)
  values (caller, 'day', date_trunc('day', request_time), 1)
  on conflict (user_id, bucket, window_start) do update set hits = ai_rate_limits.hits + 1
  returning hits into day_hits;
  return minute_hits <= 12 and day_hits <= 100;
end;
$$;
revoke all on function public.consume_ai_quota() from public, anon;
grant execute on function public.consume_ai_quota() to authenticated;
