-- =====================================================================
-- PiloBrain Cabinet OS (lot 2) - sessions. Additive et idempotente.
-- Ne touche pas a l'immobilier.
-- =====================================================================
create table if not exists sessions_formation (
  id uuid primary key default gen_random_uuid(),
  client_id uuid not null references clients(id) on delete cascade,
  offre_id uuid references catalogue_offres(id) on delete set null,
  titre text not null,
  type_service text not null default 'formation'
    check (type_service in ('formation','coaching','accompagnement','conseil','autre')),
  date_session date not null,
  heure_debut time,
  duree_minutes integer,
  lieu text,                         -- ex. "Tunis, Lac 2 - presentiel" ou "En ligne"
  places integer not null default 12,
  inscrits integer not null default 0,
  statut text not null default 'programmee' check (statut in ('programmee','terminee','annulee')),
  satisfaction numeric(3,1),         -- note moyenne /5, renseignee a la cloture
  chiffre_affaires numeric,          -- renseigne a la cloture
  resultat text,                     -- ex. "11 certifies PMP"
  created_at timestamptz not null default now()
);

create index if not exists idx_sessions_formation_client on sessions_formation(client_id, date_session);

alter table sessions_formation enable row level security;

drop policy if exists "sessions_formation_select" on sessions_formation;
create policy "sessions_formation_select" on sessions_formation
  for select using (client_id = public.get_my_client_id());
drop policy if exists "sessions_formation_insert" on sessions_formation;
create policy "sessions_formation_insert" on sessions_formation
  for insert with check (client_id = public.get_my_client_id());
drop policy if exists "sessions_formation_update" on sessions_formation;
create policy "sessions_formation_update" on sessions_formation
  for update using (client_id = public.get_my_client_id()) with check (client_id = public.get_my_client_id());
drop policy if exists "sessions_formation_delete" on sessions_formation;
create policy "sessions_formation_delete" on sessions_formation
  for delete using (client_id = public.get_my_client_id());
