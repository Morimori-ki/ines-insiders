-- Cash Rebate app: storage in Ines' own Supabase project.
-- Paste this whole file into Supabase → SQL Editor → New query → Run. Safe to run again.
--
-- One table holds every saved document (profile, purchases, statement checks), keyed by the signed-in
-- user and a path such as "me/profile" or "me/profile/tx/abc123". Row Level Security means a row can
-- only be read or changed by the user who owns it. Without a signed-in session, nothing is visible.

create table if not exists public.ines_docs (
  user_id    uuid        not null default auth.uid() references auth.users (id) on delete cascade,
  app        text        not null,
  path       text        not null,
  data       jsonb       not null,
  updated_at timestamptz not null default now(),
  primary key (user_id, app, path)
);

alter table public.ines_docs enable row level security;
alter table public.ines_docs force row level security;

-- Nobody but a signed-in owner gets in: the anonymous role has no rights at all.
revoke all on public.ines_docs from anon;
grant select, insert, update, delete on public.ines_docs to authenticated;

drop policy if exists "owner reads"   on public.ines_docs;
drop policy if exists "owner inserts" on public.ines_docs;
drop policy if exists "owner updates" on public.ines_docs;
drop policy if exists "owner deletes" on public.ines_docs;

create policy "owner reads"   on public.ines_docs for select to authenticated using ((select auth.uid()) = user_id);
create policy "owner inserts" on public.ines_docs for insert to authenticated with check ((select auth.uid()) = user_id);
create policy "owner updates" on public.ines_docs for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "owner deletes" on public.ines_docs for delete to authenticated using ((select auth.uid()) = user_id);

-- Keep updated_at current.
create or replace function public.ines_docs_touch() returns trigger language plpgsql set search_path = '' as $$
begin new.updated_at := now(); return new; end $$;
drop trigger if exists ines_docs_touch on public.ines_docs;
create trigger ines_docs_touch before update on public.ines_docs for each row execute function public.ines_docs_touch();

-- Live updates between your phone and computer (still filtered by the policies above).
do $$ begin
  alter publication supabase_realtime add table public.ines_docs;
exception when duplicate_object then null; when undefined_object then null; end $$;

-- Check: this should list 4 policies and rls_enabled = true.
select c.relrowsecurity as rls_enabled, (select count(*) from pg_policies p where p.tablename = 'ines_docs') as policies
from pg_class c where c.relname = 'ines_docs';
