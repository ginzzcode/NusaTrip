alter table public.trips add column if not exists ai_plan jsonb;

create table public.ai_rate_limits (
  user_id uuid not null references auth.users(id) on delete cascade,
  bucket text not null,
  window_start timestamptz not null,
  hits integer not null check (hits > 0),
  primary key (user_id, bucket, window_start)
);
alter table public.ai_rate_limits enable row level security;
revoke all on public.ai_rate_limits from anon, authenticated;

create or replace function public.consume_ai_quota()
returns boolean
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  caller uuid := auth.uid();
  current_time timestamptz := now();
  minute_hits integer;
  day_hits integer;
begin
  if caller is null then raise exception 'Authentication required'; end if;
  delete from public.ai_rate_limits where user_id = caller and window_start < current_time - interval '2 days';
  insert into public.ai_rate_limits (user_id, bucket, window_start, hits)
  values (caller, 'minute', date_trunc('minute', current_time), 1)
  on conflict (user_id, bucket, window_start) do update set hits = ai_rate_limits.hits + 1
  returning hits into minute_hits;
  insert into public.ai_rate_limits (user_id, bucket, window_start, hits)
  values (caller, 'day', date_trunc('day', current_time), 1)
  on conflict (user_id, bucket, window_start) do update set hits = ai_rate_limits.hits + 1
  returning hits into day_hits;
  return minute_hits <= 12 and day_hits <= 100;
end;
$$;
revoke all on function public.consume_ai_quota() from public, anon;
grant execute on function public.consume_ai_quota() to authenticated;

-- A preferences row must not reference another user's trip.
drop policy if exists "Users can insert own preferences" on public.trip_preferences;
create policy "Users can insert own preferences" on public.trip_preferences for insert
with check (auth.uid() = user_id and (trip_id is null or exists (
  select 1 from public.trips t where t.id = trip_id and t.user_id = auth.uid()
)));
drop policy if exists "Users can update own preferences" on public.trip_preferences;
create policy "Users can update own preferences" on public.trip_preferences for update
using (auth.uid() = user_id)
with check (auth.uid() = user_id and (trip_id is null or exists (
  select 1 from public.trips t where t.id = trip_id and t.user_id = auth.uid()
)));
