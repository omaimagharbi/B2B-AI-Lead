-- =====================================================================
-- PiloBrain Cabinet OS (lot 1) - migration additive et idempotente.
-- Ne touche pas a l'immobilier. Peut etre executee plusieurs fois.
-- =====================================================================

-- 1. Prospects : origine (outbound = on les contacte, inbound = ils nous contactent)
alter table targets add column if not exists origine_type text;
alter table targets add column if not exists origine_source text; -- linkedin, import, cv, webinaire, facebook, google_maps, web...
do $$ begin
  alter table targets add constraint targets_origine_type_check check (origine_type is null or origine_type in ('outbound','inbound'));
exception when duplicate_object then null; end $$;

-- 2. Catalogue : type de service (formation, coaching, accompagnement, conseil, autre)
alter table catalogue_offres add column if not exists type_service text not null default 'formation';
do $$ begin
  alter table catalogue_offres add constraint catalogue_offres_type_service_check
    check (type_service in ('formation','coaching','accompagnement','conseil','autre'));
exception when duplicate_object then null; end $$;

-- 3. Calendrier : plus de types d'evenements (session, appel, rapport, publication)
alter table calendrier_entrees drop constraint if exists calendrier_entrees_type_check;
alter table calendrier_entrees add constraint calendrier_entrees_type_check
  check (type in ('rdv','evenement','appel_offre','autre','session','appel','rapport','publication'));
alter table calendrier_entrees add column if not exists membre_id uuid references client_users(id) on delete set null;

-- 4. Politique de mise a jour du calendrier (elle n'existait pas : seules select/insert/delete)
drop policy if exists "calendrier_entrees_update" on calendrier_entrees;
create policy "calendrier_entrees_update" on calendrier_entrees
  for update using (client_id = public.get_my_client_id()) with check (client_id = public.get_my_client_id());
