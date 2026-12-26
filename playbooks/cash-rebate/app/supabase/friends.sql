-- Ines finance for friends: the database, in its own Supabase project (never Ines' own).
-- Paste this whole file into Supabase → SQL Editor → New query → Run. Safe to run again.
-- The last result lists the invite links to send, one per friend.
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
  return 'Done. Ask them to change it under Settings and backup.';
end $$;

-- One more invite:  select private.new_invite('Name');
create or replace function private.new_invite(friend_in text default null) returns text language sql set search_path = '' as $$
  insert into private.invites (code, friend) values (upper(left(replace(gen_random_uuid()::text, '-', ''), 12)), friend_in)
  returning 'https://morimori-ki.github.io/ines-insiders/friends/#invite=' || code;
$$;
revoke all on all functions in schema private from public, anon, authenticated;

-- Cards friends asked for that the app doesn't have yet: names and counts only.
create or replace view private.card_requests as
  select r ->> 'name' as card, count(*) as friends, min(r ->> 'requested') as first_asked
  from public.ines_docs d cross join lateral jsonb_array_elements(case when jsonb_typeof(d.data -> 'cardRequests') = 'array' then d.data -> 'cardRequests' else '[]' end) r
  where d.path = 'me/profile' group by 1 order by 2 desc, 1;

-- Feedback friends sent, newest first:  select * from private.feedback;
create or replace view private.feedback as
  select (d.data ->> 'at')::timestamptz as sent, u.email as friend, d.data ->> 'text' as feedback, d.data ->> 'screen' as screen
  from public.ines_docs d join auth.users u on u.id = d.user_id
  where d.path like 'me/feedback/%' order by 1 desc;
revoke all on private.feedback from public, anon, authenticated;

-- Makes 15 invites in all. Running it again only fills up to 15.
select count(private.new_invite()) as invites_made from generate_series(1, 15 - (select count(*)::int from private.invites));

-- Check: rls_on = true and policies = 4 on every line. Send each unused link to one friend.
select 'https://morimori-ki.github.io/ines-insiders/friends/#invite=' || i.code as invite_link, i.used_at,
       (select relrowsecurity and relforcerowsecurity from pg_class where oid = 'public.ines_docs'::regclass) as rls_on,
       (select count(*) from pg_policies where schemaname = 'public' and tablename = 'ines_docs') as policies
from private.invites i order by i.created_at, i.code;
