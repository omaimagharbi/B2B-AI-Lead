-- =====================================================================
-- PiloBrain Cabinet OS (lot 13) - signaux sociaux (saisie manuelle + analyse IA). Additive et idempotente.
-- Ne touche pas a l'immobilier. Aucune donnee n'est lue automatiquement sur LinkedIn ou Facebook.
-- =====================================================================
create table if not exists signaux_sociaux (
  id uuid primary key default gen_random_uuid(),
  client_id uuid not null references clients(id) on delete cascade,
  reseau text not null default 'linkedin' check (reseau in ('linkedin','facebook','instagram','autre')),
  type_signal text not null default 'besoin' check (type_signal in ('reaction','commentaire','message','visite','partage','besoin','autre')),
  auteur_nom text not null,
  profil_url text,
  extrait text,                       -- texte colle par le cabinet (commentaire, message, publication)
  service text,                       -- service du catalogue juge compatible (nom)
  compatibilite integer check (compatibilite is null or compatibilite between 0 and 100),
  "analyse" text,                      -- resume produit par l'IA ou saisi a la main
  statut text not null default 'nouveau' check (statut in ('nouveau','converti','ignore')),
  created_at timestamptz not null default now()
);

create index if not exists idx_signaux_client on signaux_sociaux(client_id, created_at desc);

alter table signaux_sociaux enable row level security;

drop policy if exists "signaux_select" on signaux_sociaux;
create policy "signaux_select" on signaux_sociaux for select using (client_id = public.get_my_client_id());
drop policy if exists "signaux_insert" on signaux_sociaux;
create policy "signaux_insert" on signaux_sociaux for insert with check (client_id = public.get_my_client_id());
drop policy if exists "signaux_update" on signaux_sociaux;
create policy "signaux_update" on signaux_sociaux for update using (client_id = public.get_my_client_id()) with check (client_id = public.get_my_client_id());
drop policy if exists "signaux_delete" on signaux_sociaux;
create policy "signaux_delete" on signaux_sociaux for delete using (client_id = public.get_my_client_id());
