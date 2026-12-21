-- RG 2027 · update 2: sleutel voor de versleutelde afbeeldingen
-- Alleen ingelogde gebruikers (team/admin) mogen de sleutel lezen; anoniem niets.
-- De sleutelwaarde zelf staat NIET in dit bestand (alleen op de Mac van de beheerder).

create table if not exists public.app_secrets (
  name  text primary key,
  value text not null
);

alter table public.app_secrets enable row level security;

revoke all on public.app_secrets from anon, authenticated;
grant select on public.app_secrets to authenticated;

drop policy if exists "lezen ingelogd" on public.app_secrets;
create policy "lezen ingelogd" on public.app_secrets
  for select to authenticated using (true);

-- Daarna, met de echte waarde (niet in git):
-- insert into public.app_secrets (name, value) values ('image_key', '<sleutel>')
--   on conflict (name) do update set value = excluded.value;
