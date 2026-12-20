-- Update 1 voor de RG-app. Plak dit in Supabase → SQL Editor → Run.
-- Veilig om opnieuw te draaien.
--
-- 1. Versienummer: een telefoon kan alleen opslaan als niemand tussendoor heeft opgeslagen.
--    Anders haalt de app eerst de nieuwste stand op en voegt die samen.
-- 2. Afscherming: zonder login is alleen de namenlijst te zien en kun je toegang aanvragen.
-- 3. Live-updates en wie-is-online alleen voor ingelogde gebruikers.
-- 4. Afgeschermde opslag voor plattegronden, audioplannen en teamfoto's.

-- 1. Versienummer
alter table public.checklist_state add column if not exists version bigint not null default 0;

-- 2. Data alleen voor ingelogde gebruikers
revoke select on public.checklist_state from anon;
drop policy if exists "lezen" on public.checklist_state;
create policy "lezen" on public.checklist_state for select to authenticated using (true);

-- Namen voor het inlogscherm (alleen de namen, verder niets)
create or replace function public.login_names()
returns jsonb
language sql
stable
security definer
set search_path = public
as $$
  select coalesce(data -> '_users', '[]'::jsonb) from public.checklist_state where id = 1;
$$;

-- Toegang aanvragen zonder login: voegt alleen een verzoek toe, met grenzen tegen misbruik
create or replace function public.request_access(p_name text)
returns text
language plpgsql
security definer
set search_path = public
as $$
declare
  n   text   := btrim(coalesce(p_name, ''));
  ms  bigint := (extract(epoch from clock_timestamp()) * 1000)::bigint;
  reqs jsonb;
begin
  -- Alleen letters (ook é, ü), cijfers, spatie, punt en streepje: geen ' " < > enz.
  if length(n) < 2 or length(n) > 40 or n !~ '^[[:alpha:][:digit:] .-]+$' then
    return 'ongeldig';
  end if;

  select coalesce(data -> '_accessRequests', '[]'::jsonb) into reqs
  from public.checklist_state where id = 1 for update;

  if exists (select 1 from jsonb_array_elements(reqs) e
             where lower(e ->> 'name') = lower(n) and e ->> 'status' = 'pending') then
    return 'bestaat';
  end if;
  if (select count(*) from jsonb_array_elements(reqs) e where e ->> 'status' = 'pending') >= 20 then
    return 'vol';
  end if;

  update public.checklist_state
  set data = jsonb_set(data, '{_accessRequests}', reqs || jsonb_build_array(jsonb_build_object(
        'id', ms::text || '_' || substr(md5(random()::text), 1, 4),
        'name', n, 'ts', ms, 'status', 'pending'))),
      version = version + 1
  where id = 1;
  return 'ok';
end;
$$;

revoke all on function public.login_names()         from public;
revoke all on function public.request_access(text)  from public;
grant execute on function public.login_names()        to anon, authenticated;
grant execute on function public.request_access(text) to anon, authenticated;

-- 3. Live-kanalen: alleen ingelogde gebruikers mogen berichten ontvangen en versturen
drop policy if exists "team ontvangt" on realtime.messages;
drop policy if exists "team verstuurt" on realtime.messages;
create policy "team ontvangt"  on realtime.messages for select to authenticated using (true);
create policy "team verstuurt" on realtime.messages for insert to authenticated with check (true);

-- 4. Afgeschermde opslag voor afbeeldingen
insert into storage.buckets (id, name, public)
values ('rg-assets', 'rg-assets', false)
on conflict (id) do update set public = false;

drop policy if exists "team leest afbeeldingen" on storage.objects;
create policy "team leest afbeeldingen" on storage.objects
  for select to authenticated using (bucket_id = 'rg-assets');
