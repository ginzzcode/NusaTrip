-- Run only against a disposable local database after both migrations.
-- These are actual PostgreSQL policy/quota assertions, not mocked unit tests.
begin;

insert into auth.users (id, email) values
  ('a1111111-1111-4111-8111-111111111111', 'ai-a@example.test'),
  ('b1111111-1111-4111-8111-111111111111', 'ai-b@example.test');
insert into public.trips (id, user_id, title) values
  ('c1111111-1111-4111-8111-111111111111', 'b1111111-1111-4111-8111-111111111111', 'Private B');

set local role authenticated;
select set_config('request.jwt.claim.sub', 'a1111111-1111-4111-8111-111111111111', true);

do $$
declare i integer;
begin
  if exists (select 1 from public.trips where id = 'c1111111-1111-4111-8111-111111111111') then
    raise exception 'Cross-user read allowed';
  end if;
  update public.trips set title = 'Unauthorized' where id = 'c1111111-1111-4111-8111-111111111111';
  if found then raise exception 'Cross-user update allowed'; end if;
  begin
    insert into public.trip_preferences (user_id, trip_id) values
      ('a1111111-1111-4111-8111-111111111111', 'c1111111-1111-4111-8111-111111111111');
    raise exception 'Cross-user preference reference allowed';
  exception when insufficient_privilege then null;
  end;
  for i in 1..12 loop
    if not public.consume_ai_quota() then raise exception 'Quota rejected too early'; end if;
  end loop;
  if public.consume_ai_quota() then raise exception 'Quota failed to limit user A'; end if;
end $$;

select set_config('request.jwt.claim.sub', 'b1111111-1111-4111-8111-111111111111', true);
do $$ begin
  if not public.consume_ai_quota() then raise exception 'User A consumed user B quota'; end if;
  if not exists (select 1 from public.trips where id = 'c1111111-1111-4111-8111-111111111111') then
    raise exception 'User B cannot read own trip';
  end if;
end $$;

reset role;
rollback;
