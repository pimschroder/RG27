-- Databaseopzet voor de RG-app. Plak dit in Supabase → SQL Editor → Run.
-- Veilig om opnieuw te draaien: bestaande data blijft staan.
--
-- Toegang: alles alleen voor ingelogde gebruikers. Zonder login zijn alleen de namen
-- te zien en kun je toegang aanvragen (zie update-1.sql, die hier ook bij hoort).
-- Zet daarom "Allow new users to sign up" UIT in Authentication.

-- Tabellen
create table if not exists public.checklist_state (
  id   integer primary key check (id = 1),
  data jsonb not null default '{}'::jsonb
);

create table if not exists public.checklist_backups (
  id      bigint generated always as identity primary key,
  label   text,
  ts      bigint not null,
  payload jsonb not null
);

create table if not exists public.game_scores (
  id     bigint generated always as identity primary key,
  player text not null,
  score  integer not null,
  ts     bigint not null
);

-- endpoint wordt uit subscription gehaald; de app doet een upsert op deze kolom
create table if not exists public.push_subscriptions (
  id           bigint generated always as identity primary key,
  user_name    text,
  subscription jsonb not null,
  endpoint     text generated always as (subscription ->> 'endpoint') stored unique,
  updated_at   timestamptz not null default now()
);

-- Rechten: eerst alles dicht, daarna alleen wat de app gebruikt
revoke all on public.checklist_state, public.checklist_backups,
              public.game_scores, public.push_subscriptions from anon, authenticated;

grant select, insert, update on public.checklist_state    to authenticated;
grant select, insert         on public.checklist_backups  to authenticated;
grant select, insert         on public.game_scores        to authenticated;
grant select, insert, update on public.push_subscriptions to authenticated;
grant select, delete         on public.push_subscriptions to service_role;

-- Row Level Security
alter table public.checklist_state    enable row level security;
alter table public.checklist_backups  enable row level security;
alter table public.game_scores        enable row level security;
alter table public.push_subscriptions enable row level security;

drop policy if exists "lezen"      on public.checklist_state;
drop policy if exists "toevoegen"  on public.checklist_state;
drop policy if exists "wijzigen"   on public.checklist_state;
create policy "lezen"     on public.checklist_state for select to authenticated using (true);
create policy "toevoegen" on public.checklist_state for insert to authenticated with check (true);
create policy "wijzigen"  on public.checklist_state for update to authenticated using (true) with check (true);

drop policy if exists "lezen"     on public.checklist_backups;
drop policy if exists "toevoegen" on public.checklist_backups;
create policy "lezen"     on public.checklist_backups for select to authenticated using (true);
create policy "toevoegen" on public.checklist_backups for insert to authenticated with check (true);

drop policy if exists "lezen"     on public.game_scores;
drop policy if exists "toevoegen" on public.game_scores;
create policy "lezen"     on public.game_scores for select to authenticated using (true);
create policy "toevoegen" on public.game_scores for insert to authenticated with check (true);

drop policy if exists "lezen"     on public.push_subscriptions;
drop policy if exists "toevoegen" on public.push_subscriptions;
drop policy if exists "wijzigen"  on public.push_subscriptions;
create policy "lezen"     on public.push_subscriptions for select to authenticated using (true);
create policy "toevoegen" on public.push_subscriptions for insert to authenticated with check (true);
create policy "wijzigen"  on public.push_subscriptions for update to authenticated using (true) with check (true);

-- Lege startrij. _resetTs laat telefoons met data van vorig jaar hun lokale kopie
-- vervangen. De namen zijn die van 2026; aanpassen kan later in het adminpaneel.
insert into public.checklist_state (id, data)
select 1, jsonb_build_object(
  '_resetTs', t.ms,
  '_usersTs', t.ms,
  '_users', '["Aaron","Anne-Gert","Damian","Emil","Gaëlle","Jarno","Jules","Lucas","Michiel","Peter","Pim","Remco","Robin","Rosan"]'::jsonb
)
from (select (extract(epoch from now()) * 1000)::bigint as ms) t
on conflict (id) do nothing;

-- Daarna ook supabase/update-1.sql draaien (versienummer, afscherming, live-kanalen, opslag).
