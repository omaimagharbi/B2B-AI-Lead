-- =====================================================================
-- PiloBrain Cabinet OS (lot 15) - alignement sur la maquette. Additive et idempotente.
-- Ne touche pas a l'immobilier. Depend de 84, 88 et 89.
-- =====================================================================

-- Prospects : service vise (nom d'un service du catalogue), secteur et budget en TND
alter table targets add column if not exists offre_visee text;
alter table targets add column if not exists secteur text;
alter table targets add column if not exists budget_tnd numeric;

-- Preferences de detection des signaux sociaux (page Ciblage)
alter table clients add column if not exists signaux_prefs jsonb;

-- Signaux : nouveaux types (nouveaux abonnes) et reseau X (Twitter)
alter table signaux_sociaux drop constraint if exists signaux_sociaux_type_signal_check;
alter table signaux_sociaux add constraint signaux_sociaux_type_signal_check
  check (type_signal in ('reaction','commentaire','message','visite','partage','abonne','besoin','autre'));
alter table signaux_sociaux drop constraint if exists signaux_sociaux_reseau_check;
alter table signaux_sociaux add constraint signaux_sociaux_reseau_check
  check (reseau in ('linkedin','facebook','instagram','x','autre'));
