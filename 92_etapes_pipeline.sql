-- ============================================================================
-- 92 : Etapes du pipeline Cabinet - accepte toutes les etapes utilisees par l'app
-- A executer dans Supabase > SQL Editor. Sur a rejouer (aucune donnee modifiee).
--
-- Probleme : la contrainte targets_etape_pipeline_check (migration 30) n'accepte que
-- 7 etapes. L'app en utilise 10 : discussion_engagee, rdv_planifie et a_recontacter
-- etaient refusees (erreur "violates check constraint targets_etape_pipeline_check"
-- quand on deplace une carte dans le Pipeline).
-- ============================================================================

alter table targets drop constraint if exists targets_etape_pipeline_check;
alter table targets add constraint targets_etape_pipeline_check
  check (etape_pipeline in (
    'nouveau', 'contacte', 'discussion_engagee', 'qualifie', 'proposition',
    'rdv_planifie', 'negociation', 'gagne', 'a_recontacter', 'perdu'
  ));
