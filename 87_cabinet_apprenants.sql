-- =====================================================================
-- PiloBrain Cabinet OS (lot 6) - apprenants. Additive et idempotente.
-- Ne touche pas a l'immobilier. Depend de 85_cabinet_os_lot2.sql (sessions_formation).
-- =====================================================================
create table if not exists apprenants (
  id uuid primary key default gen_random_uuid(),
  client_id uuid not null references clients(id) on delete cascade,
  target_id uuid references targets(id) on delete set null,          -- entreprise ou prospect rattache (facultatif)
  session_id uuid references sessions_formation(id) on delete set null,
  offre_id uuid references catalogue_offres(id) on delete set null,
  nom text not null,
  email text,
  telephone text,
  organisation text,                 -- "Particulier" ou nom de l'entreprise
  service text,                      -- libelle du service suivi (copie du catalogue ou saisie libre)
  groupe text,                       -- ex. "Groupe 3", "Intra", "Seance 2/3"
  progression integer not null default 0 check (progression between 0 and 100),
  presence integer not null default 0 check (presence between 0 and 100),
  resultat text not null default 'en_cours' check (resultat in ('en_cours','reussi','a_repasser','abandon')),
  paiement text not null default 'en_attente' check (paiement in ('paye','partiel','en_attente')),
  montant numeric,                   -- montant du pour cet apprenant (devise du cabinet)
  attestation_date date,             -- renseignee quand l'attestation est delivree
  created_at timestamptz not null default now()
);

create index if not exists idx_apprenants_client on apprenants(client_id, created_at desc);
create index if not exists idx_apprenants_target on apprenants(target_id);

alter table apprenants enable row level security;

drop policy if exists "apprenants_select" on apprenants;
create policy "apprenants_select" on apprenants for select using (client_id = public.get_my_client_id());
drop policy if exists "apprenants_insert" on apprenants;
create policy "apprenants_insert" on apprenants for insert with check (client_id = public.get_my_client_id());
drop policy if exists "apprenants_update" on apprenants;
create policy "apprenants_update" on apprenants for update using (client_id = public.get_my_client_id()) with check (client_id = public.get_my_client_id());
drop policy if exists "apprenants_delete" on apprenants;
create policy "apprenants_delete" on apprenants for delete using (client_id = public.get_my_client_id());
