-- Boutique One Sport en livraison directe par le fournisseur.
-- Les coûts d'achat ne sont jamais lisibles par le public : il passe par shop_catalogue().

create table public.shop_settings (
  id int primary key default 1 check (id = 1),
  tva numeric(5,2) not null default 20 check (tva >= 0 and tva < 100),
  port_cents int not null default 490 check (port_cents >= 0),
  franco_cents int check (franco_cents > 0),
  ouverte boolean not null default false,
  printful_auto boolean not null default false
);
insert into public.shop_settings default values;

create table public.shop_articles (
  id uuid primary key default gen_random_uuid(),
  produit text not null,
  nom text not null,
  variante text not null default '',
  prix_cents int not null check (prix_cents > 0),
  cout_cents int check (cout_cents >= 0),
  port_cents int not null default 0 check (port_cents >= 0),
  fournisseur text not null default 'manuel' check (fournisseur in ('manuel', 'printful')),
  fournisseur_ref text,
  personnalise boolean not null default false,
  actif boolean not null default false,
  created_at timestamptz not null default now(),
  unique (produit, variante),
  -- Un article ne peut être mis en vente sans coût connu, ni sans référence chez un fournisseur connecté.
  check (not actif or (cout_cents is not null and (fournisseur = 'manuel' or fournisseur_ref is not null)))
);

create table public.shop_orders (
  id uuid primary key default gen_random_uuid(),
  ref text not null unique,
  statut text not null default 'attente' check (statut in ('attente', 'payee', 'annulee', 'remboursee')),
  email text,
  client jsonb,
  lignes jsonb not null,
  port_cents int not null,
  total_cents int not null,
  langue text not null default 'fr',
  stripe_session text unique,
  paye_le timestamptz,
  created_at timestamptz not null default now()
);

create table public.shop_envois (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.shop_orders(id) on delete cascade,
  fournisseur text not null,
  statut text not null default 'a_envoyer' check (statut in ('a_envoyer', 'a_valider', 'commande', 'expedie', 'erreur')),
  fournisseur_id text,
  transporteur text,
  suivi_url text,
  erreur text,
  maj timestamptz not null default now(),
  unique (order_id, fournisseur)
);

create table public.shop_retractations (
  id uuid primary key default gen_random_uuid(),
  ref text not null,
  order_id uuid references public.shop_orders(id),
  prenom text not null,
  nom text not null,
  email text not null,
  articles text,
  statut text not null default 'recue' check (statut in ('recue', 'a_verifier', 'acceptee', 'remboursee', 'refusee')),
  recue_le timestamptz not null default now()
);
create index on public.shop_retractations (order_id);

create function public.shop_is_admin() returns boolean
language sql stable security definer set search_path = '' as
$$ select exists (select 1 from public.profiles where id = auth.uid() and role::text = 'superadmin') $$;

create function public.shop_catalogue() returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'ouverte', s.ouverte, 'port_cents', s.port_cents, 'franco_cents', s.franco_cents,
    'articles', case when s.ouverte then coalesce((select jsonb_agg(jsonb_build_object('id', a.id, 'produit', a.produit, 'variante', a.variante, 'prix_cents', a.prix_cents, 'personnalise', a.personnalise) order by a.produit, a.created_at)
      from public.shop_articles a where a.actif), '[]'::jsonb) else '[]'::jsonb end)
  from public.shop_settings s $$;

alter table public.shop_settings enable row level security;
alter table public.shop_articles enable row level security;
alter table public.shop_orders enable row level security;
alter table public.shop_envois enable row level security;
alter table public.shop_retractations enable row level security;

create policy admin on public.shop_settings for all to authenticated using ((select public.shop_is_admin())) with check ((select public.shop_is_admin()));
create policy admin on public.shop_articles for all to authenticated using ((select public.shop_is_admin())) with check ((select public.shop_is_admin()));
create policy admin on public.shop_orders for all to authenticated using ((select public.shop_is_admin())) with check ((select public.shop_is_admin()));
create policy admin on public.shop_envois for all to authenticated using ((select public.shop_is_admin())) with check ((select public.shop_is_admin()));
create policy admin on public.shop_retractations for all to authenticated using ((select public.shop_is_admin())) with check ((select public.shop_is_admin()));

-- Droits explicites (obligatoires pour les nouvelles tables Supabase depuis le 30 octobre 2026).
revoke all on public.shop_settings, public.shop_articles, public.shop_orders, public.shop_envois, public.shop_retractations from anon;
grant select, insert, update, delete on public.shop_settings, public.shop_articles, public.shop_orders, public.shop_envois, public.shop_retractations to authenticated, service_role;
revoke all on function public.shop_is_admin() from public, anon;
grant execute on function public.shop_is_admin() to authenticated;
revoke all on function public.shop_catalogue() from public;
grant execute on function public.shop_catalogue() to anon, authenticated, service_role;
