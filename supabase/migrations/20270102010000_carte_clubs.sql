-- Carte mondiale des clubs affiliés. Un club n'y figure que si son directeur l'y place lui-même.
create table public.clubs_carte (
  club_id uuid primary key references public.clubs(id) on delete cascade,
  nom text not null check (char_length(btrim(nom)) between 2 and 80),
  sport text not null check (sport in ('football', 'basketball', 'rugby', 'handball', 'tennis', 'judo', 'volleyball')),
  ville text not null check (char_length(btrim(ville)) between 1 and 80),
  pays text not null check (char_length(btrim(pays)) between 2 and 60),
  lat numeric(6,3) not null check (lat between -85 and 85),
  lng numeric(6,3) not null check (lng between -180 and 180),
  site text check (char_length(site) <= 200 and site ~ '^https://[^[:space:]]+$'),
  visible boolean not null default true,
  maj_le timestamptz not null default now()
);

create function public.club_carte_autorise(cible uuid) returns boolean
language sql stable security definer set search_path = '' as
$$ select exists (select 1 from public.profiles p where p.id = auth.uid()
   and (p.role::text = 'superadmin' or (p.role::text = 'directeur' and p.club_id::text = cible::text))) $$;

create function public.clubs_affilies() returns jsonb
language sql stable security definer set search_path = '' as
$$ select coalesce(jsonb_agg(jsonb_build_object('nom', nom, 'sport', sport, 'ville', ville, 'pays', pays, 'lat', lat, 'lng', lng, 'site', site) order by nom), '[]'::jsonb)
   from public.clubs_carte where visible $$;

alter table public.clubs_carte enable row level security;
create policy gestion on public.clubs_carte for all to authenticated
  using (public.club_carte_autorise(club_id)) with check (public.club_carte_autorise(club_id));

revoke all on public.clubs_carte from anon;
grant select, insert, update, delete on public.clubs_carte to authenticated, service_role;
revoke all on function public.club_carte_autorise(uuid) from public, anon;
grant execute on function public.club_carte_autorise(uuid) to authenticated;
revoke all on function public.clubs_affilies() from public;
grant execute on function public.clubs_affilies() to anon, authenticated, service_role;
