-- Moolah for friends: tell Claude the moment a friend asks for a card the app doesn't have.
-- Run friends.sql first. Then put the token in the last line of this file, paste it all into
-- Supabase → SQL Editor → New query → Run. Safe to run again, for example with a new token.
--
-- What leaves the database: the card names friends typed. Never who asked, or anything else they saved.
-- The token can only start the one scheduled task below. It is kept in Supabase's Vault. NEVER commit it here.

create extension if not exists pg_net with schema extensions;

-- One line per card already sent, so the same card isn't sent twice.
create table if not exists private.card_alerts (
  card       text primary key,   -- lower case, single spaces
  sent_at    timestamptz not null default now(),
  request_id bigint              -- its line in net._http_response, kept there for about 6 hours
);
revoke all on private.card_alerts from public, anon, authenticated;

create or replace function private.card_names(data jsonb) returns table (card text, name text) language sql immutable set search_path = '' as $$
  select distinct on (1) lower(n), n from (
    select btrim(left(regexp_replace(r ->> 'name', '[[:space:][:cntrl:]]+', ' ', 'g'), 80)) as n
    from jsonb_array_elements(case when jsonb_typeof(data -> 'cardRequests') = 'array' then data -> 'cardRequests' else '[]' end) r) x
  where n <> '' order by 1, 2;
$$;

-- Starts the scheduled task "New card request in Moolah". The request goes out after the friend's save is done.
create or replace function private.send_card_alert(message text) returns bigint language sql set search_path = '' as $$
  select net.http_post(
    url := 'https://api.anthropic.com/v1/claude_code/routines/trig_01GpUF2ATHY9ZeKKT1pGuCnp/fire',
    body := jsonb_build_object('text', message),
    headers := jsonb_build_object('Content-Type', 'application/json', 'anthropic-version', '2023-06-01',
      'anthropic-beta', 'experimental-cc-routine-2026-04-01', 'Authorization', 'Bearer ' || s.decrypted_secret),
    timeout_milliseconds := 15000)
  from vault.decrypted_secrets s where s.name = 'card_alert_token';
$$;

-- Runs on each save of a friend's profile. At most 10 cards in 24 hours; the rest go out on a later save.
create or replace function private.card_alert() returns trigger language plpgsql security definer set search_path = '' as $$
declare fresh text[]; room int; req bigint;
begin
  select 10 - count(*) into room from private.card_alerts where sent_at > now() - interval '24 hours';
  if room <= 0 then return null; end if;
  with added as (
    insert into private.card_alerts (card) select c.card from private.card_names(new.data) c
     where not exists (select 1 from private.card_alerts a where a.card = c.card) limit room
    on conflict do nothing returning card)
  select array_agg(c.name) into fresh from added join private.card_names(new.data) c using (card);
  if fresh is null then return null; end if;
  req := private.send_card_alert('New cards asked for: ' || to_jsonb(fresh)::text);
  if req is null then raise exception 'no token saved'; end if;
  update private.card_alerts a set request_id = req from private.card_names(new.data) c where a.card = c.card and c.name = any (fresh);
  return null;
exception when others then   -- an alert must never stop a friend's save; the card stays unsent, so the next save tries again
  raise warning 'card alert not sent: %', sqlerrm;
  return null;
end $$;

drop trigger if exists card_alert on public.ines_docs;
create trigger card_alert after insert or update on public.ines_docs for each row
  when (new.path = 'me/profile' and new.data ? 'cardRequests') execute function private.card_alert();

-- Saves the token, then sends one first alert with every card waiting now, so you can see it work.
create or replace function private.start_card_alerts(token text) returns text language plpgsql set search_path = '' as $$
declare old uuid; waiting text[]; req bigint;
begin
  token := btrim(token);
  if token !~ '^sk-ant-[A-Za-z0-9_-]{20,}$' then raise exception 'Put the token from Claude in the last line, between the quotes. It starts with sk-ant-'; end if;
  select id into old from vault.secrets where name = 'card_alert_token';
  if old is null then perform vault.create_secret(token, 'card_alert_token'); else perform vault.update_secret(old, token); end if;
  select array_agg(distinct c.name) into waiting from public.ines_docs d cross join lateral private.card_names(d.data) c where d.path = 'me/profile';
  req := private.send_card_alert(case when waiting is null then 'Setup test: no cards waiting' else 'Setup test. Cards already waiting: ' || to_jsonb(waiting)::text end);
  insert into private.card_alerts (card, request_id) select distinct lower(w), req from unnest(waiting) w on conflict (card) do update set request_id = excluded.request_id;
  return 'Done. A test alert is on its way to your Claude project.';
end $$;

-- Did the last alerts arrive? 200 = yes, 401 = the token is wrong or was deleted, 429 = too many at once.
create or replace view private.card_alert_check as
  select a.card, a.sent_at, r.status_code, coalesce(r.error_msg, case when r.status_code <> 200 then left(r.content, 200) end) as problem
  from private.card_alerts a left join net._http_response r on r.id = a.request_id order by a.sent_at desc;

revoke all on all functions in schema private from public, anon, authenticated;
revoke all on all tables in schema private from public, anon, authenticated;

select private.start_card_alerts('PASTE-TOKEN-HERE');
