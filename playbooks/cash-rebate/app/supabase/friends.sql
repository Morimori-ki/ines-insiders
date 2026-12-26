-- Moolah for friends: the database, in its own Supabase project (never Ines' own).
-- Paste this whole file into Supabase → SQL Editor → New query → Run. Safe to run again.
-- The last result lists 16 invite links: use one yourself, send the other 15 to friends.
--
-- Who can see what: every row belongs to one account, and Row Level Security lets only that account read or
-- change it. Creating an account needs an unused invite code, checked here, not in the app.

-- ---------- Saved data ----------
create table if not exists public.ines_docs (
  user_id    uuid        not null default auth.uid() references auth.users (id) on delete cascade,
  app        text        not null check (length(app) <= 40),
  path       text        not null check (path like 'me/%' and length(path) <= 200),
  data       jsonb       not null check (octet_length(data::text) <= 100000),
  updated_at timestamptz not null default now(),
  primary key (user_id, app, path)
);

alter table public.ines_docs enable row level security;
alter table public.ines_docs force row level security;
revoke all on public.ines_docs from public, anon, authenticated;
grant select, insert, update, delete on public.ines_docs to authenticated;

drop policy if exists "owner reads"   on public.ines_docs;
drop policy if exists "owner inserts" on public.ines_docs;
drop policy if exists "owner updates" on public.ines_docs;
drop policy if exists "owner deletes" on public.ines_docs;
create policy "owner reads"   on public.ines_docs for select to authenticated using ((select auth.uid()) = user_id);
create policy "owner inserts" on public.ines_docs for insert to authenticated with check ((select auth.uid()) = user_id);
create policy "owner updates" on public.ines_docs for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "owner deletes" on public.ines_docs for delete to authenticated using ((select auth.uid()) = user_id);

create or replace function public.ines_docs_touch() returns trigger language plpgsql set search_path = '' as $$
begin new.updated_at := now(); return new; end $$;
drop trigger if exists ines_docs_touch on public.ines_docs;
create trigger ines_docs_touch before update on public.ines_docs for each row execute function public.ines_docs_touch();

-- Live updates between one person's phone and computer (the policies above still apply).
do $$ begin
  alter publication supabase_realtime add table public.ines_docs;
exception when duplicate_object then null; when undefined_object then null; end $$;

-- ---------- Invites: one code, one account. In a schema the app can't reach ----------
create schema if not exists private;
revoke all on schema private from public, anon, authenticated;

create table if not exists private.invites (
  code       text primary key,
  friend     text,          -- optional: who it's for
  created_at timestamptz not null default now(),
  used_at    timestamptz,   -- stays set if the account is deleted, so a code never works twice
  used_by    uuid
);
revoke all on private.invites from public, anon, authenticated;

create or replace function private.use_invite() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  update private.invites set used_at = now(), used_by = new.id
   where code = upper(regexp_replace(coalesce(new.raw_user_meta_data ->> 'invite', ''), '[^A-Za-z0-9]', '', 'g')) and used_at is null;
  if not found then raise exception 'invite code not valid'; end if;
  return new;
end $$;
revoke all on function private.use_invite() from public, anon, authenticated;
drop trigger if exists use_invite on auth.users;
create trigger use_invite before insert on auth.users for each row execute function private.use_invite();

-- ---------- Leaving: a friend deletes their own account and everything in it ----------
create or replace function public.delete_my_account() returns void language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null then raise exception 'not signed in'; end if;
  delete from auth.users where id = auth.uid();
end $$;
revoke all on function public.delete_my_account() from public, anon;
grant execute on function public.delete_my_account() to authenticated;

-- ---------- For Ines, in the SQL Editor ----------
-- A friend forgot their password:  select private.set_password('friend@example.com', 'a-temporary-password');
create or replace function private.set_password(email_in text, new_password text) returns text language plpgsql set search_path = '' as $$
begin
  if length(new_password) < 8 then raise exception 'use 8 characters or more'; end if;
  update auth.users set encrypted_password = extensions.crypt(new_password, extensions.gen_salt('bf')), updated_at = now() where lower(email) = lower(trim(email_in));
  if not found then return 'No account with that email.'; end if;
  return 'Done. Ask them to change it under Account and backup, in Wallet.';
end $$;

-- One more invite:  select private.new_invite('Name');
create or replace function private.new_invite(friend_in text default null) returns text language sql set search_path = '' as $$
  insert into private.invites (code, friend) values (upper(left(replace(gen_random_uuid()::text, '-', ''), 12)), friend_in)
  returning 'https://morimori-ki.github.io/ines-insiders/friends/#invite=' || code;
$$;
revoke all on all functions in schema private from public, anon, authenticated;

-- ---------- How it's going, for Ines only ----------
-- The dashboard (docs/friends/usage/) shows all of this. It opens only for accounts made admin here:
--   select private.make_admin('your-email@example.com');     (after you've joined with an invite of your own)
-- Admins aren't counted as friends in any number below. Nobody else can read these views or the dashboard.
create table if not exists private.admins (user_id uuid primary key references auth.users (id) on delete cascade);
revoke all on private.admins from public, anon, authenticated;
create or replace function private.make_admin(email_in text) returns text language plpgsql set search_path = '' as $$
begin
  insert into private.admins select id from auth.users where lower(email) = lower(trim(email_in)) on conflict do nothing;
  if exists (select 1 from private.admins a join auth.users u on u.id = a.user_id where lower(u.email) = lower(trim(email_in))) then return 'Done. You can open the dashboard.'; end if;
  return 'No account with that email yet. Join with an invite first.';
end $$;
revoke all on all functions in schema private from public, anon, authenticated;

-- Made again each time, so this file can change them and still be run again.
drop view if exists private.north_star, private.north_star_weeks, private.metrics, private.features, private.daily, private.daily_friends, private.usage, private.feedback, private.card_requests, private.friends cascade;
create view private.friends as select u.id, u.email, u.created_at from auth.users u where not exists (select 1 from private.admins a where a.user_id = u.id);

-- Cards friends asked for that the app doesn't have yet: names and counts only.
create view private.card_requests as
  select r ->> 'name' as card, count(*) as friends, min(r ->> 'requested') as first_asked
  from public.ines_docs d join private.friends u on u.id = d.user_id cross join lateral jsonb_array_elements(case when jsonb_typeof(d.data -> 'cardRequests') = 'array' then d.data -> 'cardRequests' else '[]' end) r
  where d.path = 'me/profile' group by 1 order by 2 desc, 1;

-- Feedback friends sent, newest first:  select * from private.feedback;
create view private.feedback as
  select (d.data ->> 'at')::timestamptz as sent, u.email as friend, d.data ->> 'text' as feedback, d.data ->> 'screen' as screen
  from public.ines_docs d join private.friends u on u.id = d.user_id
  where d.path like 'me/feedback/%' order by 1 desc;

-- How the app is used, one line per friend:  select * from private.usage;
-- Counts and dates only: no amounts, shops or card names. Statement imports aren't counted as logging.
create view private.usage as
  with friend as (select id, email, created_at as joined from private.friends),
  logged as (
    select d.user_id as id, (d.data ->> 'logged')::timestamptz as at, d.data ? 'edited' as corrected
    from public.ines_docs d join friend f on f.id = d.user_id
    where d.path like 'me/profile/tx/%' and d.data ->> 'source' in ('manual', 'chat') and (d.data ->> 'logged')::timestamptz >= f.joined),
  tally as (
    select user_id as id, (data ->> 'day')::date as day, coalesce((data ->> 'open')::int, 0) as opens, coalesce((data ->> 'compare')::int, 0) as compares,
           coalesce((data ->> 'followed')::int, 0) as followed, coalesce((data ->> 'other')::int, 0) as other, coalesce((data ->> 'card')::int, 0) as cards
    from public.ines_docs where path like 'me/usage/%'),
  l as (select f.id, count(g.at) as logs, count(g.at) filter (where g.at > now() - interval '7 days') as logs_7d, count(g.at) filter (where g.corrected) as corrected, min(g.at) as first_log, max(g.at) as last_log,
               coalesce(bool_or(g.at >= f.joined + interval '7 days' and g.at < f.joined + interval '14 days'), false) as week_2, coalesce(bool_or(g.at >= f.joined + interval '21 days' and g.at < f.joined + interval '28 days'), false) as week_4
        from friend f left join logged g on g.id = f.id group by f.id),
  t as (select id, sum(opens) as opens, sum(compares) as compares, sum(compares) filter (where day > (now() at time zone 'Asia/Hong_Kong')::date - 7) as compares_7d, sum(followed) as followed, sum(other) as other, min(day) filter (where cards > 0) as first_card, max(day) as last_open from tally group by id)
  select f.email as friend, f.joined, t.first_card, l.first_log, coalesce(t.opens, 0) as opens, coalesce(t.compares, 0) as compares, l.logs, coalesce(t.compares_7d, 0) as compares_7d, l.logs_7d,
         coalesce(t.followed, 0) as paid_with_suggested, coalesce(t.other, 0) as paid_another_way, l.corrected, t.last_open,
         coalesce(t.first_card <= (f.joined at time zone 'Asia/Hong_Kong')::date + 1 and l.first_log <= f.joined + interval '1 day', false) as started_in_a_day, l.week_2, l.week_4
  from friend f join l on l.id = f.id left join t on t.id = f.id order by l.logs_7d desc, f.joined;

-- The summary, most important first:  select * from private.metrics;
create view private.metrics as
  select metric, value from (
    select 1 as n, 'Friends who logged 3 or more purchases in the last 7 days' as metric, count(*) filter (where logs_7d >= 3) || ' of ' || count(*) as value from private.usage
    union all select 2, 'Added a card and logged a purchase within a day of joining', count(*) filter (where started_in_a_day) || ' of ' || count(*) from private.usage
    union all select 3, 'Purchases logged per friend, last 7 days', coalesce(round(avg(logs_7d), 1)::text, '-') from private.usage
    union all select 4, 'Card comparisons per friend, last 7 days', coalesce(round(avg(compares_7d), 1)::text, '-') from private.usage
    union all select 5, 'Still logging in week 2 (of those who joined 14+ days ago)', count(*) filter (where week_2) || ' of ' || count(*) from private.usage where joined <= now() - interval '14 days'
    union all select 6, 'Still logging in week 4 (of those who joined 28+ days ago)', count(*) filter (where week_4) || ' of ' || count(*) from private.usage where joined <= now() - interval '28 days'
    union all select 7, 'Paid with the suggested card, after seeing the answer', coalesce(round(100.0 * sum(paid_with_suggested) / nullif(sum(paid_with_suggested + paid_another_way), 0)) || '%', '-') from private.usage
    union all select 8, 'Logged entries corrected later', coalesce(round(100.0 * sum(corrected) / nullif(sum(logs), 0)) || '%', '-') from private.usage
  ) m order by n;
-- Day by day, one line per friend (Hong Kong days):  select * from private.daily_friends;
create view private.daily_friends as
  with logs as (
    select d.user_id as id, ((d.data ->> 'logged')::timestamptz at time zone 'Asia/Hong_Kong')::date as day, count(*) as n
    from public.ines_docs d join private.friends u on u.id = d.user_id
    where d.path like 'me/profile/tx/%' and d.data ->> 'source' in ('manual', 'chat') and (d.data ->> 'logged')::timestamptz >= u.created_at group by 1, 2),
  used as (
    select d.user_id as id, (d.data ->> 'day')::date as day, k.key, sum(k.value::int) as n
    from public.ines_docs d cross join lateral jsonb_each_text(d.data - 'day') k where d.path like 'me/usage/%' and k.value ~ '^\d{1,6}$' group by 1, 2, 3),
  days as (select id, day from logs union select id, day from used)
  select x.day, u.email as friend, x.day > (u.created_at at time zone 'Asia/Hong_Kong')::date as returning_friend,
         coalesce((select n from used where id = x.id and day = x.day and key = 'open'), 0) as opens,
         coalesce(l.n, 0) as expenses_logged,
         coalesce((select n from used where id = x.id and day = x.day and key = 'compare'), 0) as card_checks,
         (select string_agg(key || ' ' || n, ', ' order by n desc, key) from used where id = x.id and day = x.day and key not in ('open', 'compare', 'followed', 'other')) as other_features
  from days x join private.friends u on u.id = x.id left join logs l on l.id = x.id and l.day = x.day order by x.day desc, u.email;

-- The daily numbers:  select * from private.daily;
create view private.daily as
  select day, count(*) as friends_active, count(*) filter (where returning_friend) as friends_returning,
         count(*) filter (where expenses_logged > 0) as logged_an_expense, count(*) filter (where card_checks > 0) as checked_a_card,
         count(*) filter (where expenses_logged > 0 and card_checks > 0) as did_both,
         sum(expenses_logged) as expenses_logged, sum(card_checks) as card_checks,
         round(avg(expenses_logged), 1) as expenses_per_friend, round(avg(card_checks), 1) as checks_per_friend
  from private.daily_friends group by day order by day desc;

-- Which parts of the app get used:  select * from private.features;
create view private.features as
  with used as (
    select d.user_id as id, (d.data ->> 'day')::date as day, k.key, k.value::int as n
    from public.ines_docs d join private.friends u on u.id = d.user_id cross join lateral jsonb_each_text(d.data - 'day') k where d.path like 'me/usage/%' and k.value ~ '^\d{1,6}$' and k.key not in ('open', 'followed', 'other')
    union all select u.id, f.day, 'log', f.expenses_logged from private.daily_friends f join private.friends u on u.email = f.friend where f.expenses_logged > 0)
  select case key when 'log' then 'Log an expense' when 'compare' then 'Check a card' when 'card' then 'Add a card' when 'wallet' then 'Open Wallet' when 'offers' then 'Use Offers' when 'month' then 'Open the month''s spending'
           when 'how' then 'Open the workings or another card' when 'import' then 'Import a statement' when 'feedback' then 'Send feedback' when 'backup' then 'Export a backup' else key end as feature,
         count(distinct id) as friends, count(distinct id) filter (where day > (now() at time zone 'Asia/Hong_Kong')::date - 7) as friends_7d, sum(n) as times, coalesce(sum(n) filter (where day > (now() at time zone 'Asia/Hong_Kong')::date - 7), 0) as times_7d
  from used group by key order by friends_7d desc, times_7d desc;
-- North star (Agnes, 26 Dec 2026): is it a daily habit? Friends who, on at least 4 days of the week, both checked a card and logged an expense that day.
-- Next to it: friends who logged on at least 4 days, whether or not they checked a card. To change the bar, change the 4s.
create view private.north_star_weeks as
  with per_week as (select friend, date_trunc('week', day)::date as week, count(*) filter (where expenses_logged > 0 and card_checks > 0) as both_days, count(*) filter (where expenses_logged > 0) as log_days
                    from private.daily_friends group by 1, 2)
  select w::date as week_from, (select count(*) from per_week where week = w::date and both_days >= 4) as friends, (select count(*) from per_week where week = w::date and log_days >= 4) as friends_logging
  from generate_series(date_trunc('week', (now() at time zone 'Asia/Hong_Kong')::date - 49), (now() at time zone 'Asia/Hong_Kong')::date, interval '7 days') w order by 1;
create view private.north_star as -- the last 7 days, today included
  with d as (select friend, count(*) filter (where expenses_logged > 0 and card_checks > 0) as both_days, count(*) filter (where expenses_logged > 0) as log_days
             from private.daily_friends where day > (now() at time zone 'Asia/Hong_Kong')::date - 7 group by 1)
  select count(*) filter (where both_days >= 4) as friends, count(*) filter (where log_days >= 4) as friends_logging, (select count(*) from private.friends) as of_friends from d;

revoke all on all tables in schema private from public, anon, authenticated;

-- Everything the dashboard shows, in one answer. It checks who is asking first.
create or replace function public.usage_dashboard() returns jsonb language plpgsql stable security definer set search_path = '' as $$
begin
  if auth.uid() is null or not exists (select 1 from private.admins where user_id = auth.uid()) then raise exception 'not allowed' using errcode = '42501'; end if;
  return jsonb_build_object(
    'made_at', now(),
    'north_star', (select to_jsonb(x) from private.north_star x),
    'weeks',    (select coalesce(jsonb_agg(to_jsonb(x) order by x.week_from), '[]') from private.north_star_weeks x),
    'metrics',  (select coalesce(jsonb_agg(to_jsonb(x)), '[]') from private.metrics x),
    'daily',    (select coalesce(jsonb_agg(to_jsonb(x) order by x.day), '[]') from private.daily x where x.day > (now() at time zone 'Asia/Hong_Kong')::date - 30),
    'daily_friends', (select coalesce(jsonb_agg(to_jsonb(x) order by x.day desc, x.friend), '[]') from private.daily_friends x where x.day > (now() at time zone 'Asia/Hong_Kong')::date - 14),
    'features', (select coalesce(jsonb_agg(to_jsonb(x)), '[]') from private.features x),
    'friends',  (select coalesce(jsonb_agg(to_jsonb(x)), '[]') from private.usage x),
    'feedback', (select coalesce(jsonb_agg(to_jsonb(x)), '[]') from (select * from private.feedback limit 50) x),
    'card_requests', (select coalesce(jsonb_agg(to_jsonb(x)), '[]') from private.card_requests x));
end $$;
revoke all on function public.usage_dashboard() from public, anon;
grant execute on function public.usage_dashboard() to authenticated;

-- Makes 16 invites in all: one for Ines, 15 for friends. Running it again only fills up to 16.
select count(private.new_invite()) as invites_made from generate_series(1, 16 - (select count(*)::int from private.invites));

-- Check: rls_on = true and policies = 4 on every line. Send each unused link to one friend.
select 'https://morimori-ki.github.io/ines-insiders/friends/#invite=' || i.code as invite_link, i.used_at,
       (select relrowsecurity and relforcerowsecurity from pg_class where oid = 'public.ines_docs'::regclass) as rls_on,
       (select count(*) from pg_policies where schemaname = 'public' and tablename = 'ines_docs') as policies
from private.invites i order by i.created_at, i.code;
