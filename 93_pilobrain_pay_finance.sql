-- ============================================================================
-- 93 : Paiement en ligne (Konnect / Stripe) + journal financier - stockage
-- A executer dans Supabase > SQL Editor. Sur a rejouer (aucune donnee modifiee).
-- Les modules pilobrain-pay et pilobrain-finance stockent leurs commandes et leur
-- journal dans cette table cle/valeur (acces uniquement cote serveur, cle service).
-- ============================================================================

create table if not exists pilo_kv (
  k text primary key,
  v jsonb not null,
  exp timestamptz,                       -- verrous temporaires (null = permanent)
  updated_at timestamptz not null default now()
);
create index if not exists idx_pilo_kv_exp on pilo_kv (exp) where exp is not null;

-- Pas de policy : seule la cle service (supabaseAdmin, serveur) peut lire / ecrire.
alter table pilo_kv enable row level security;

-- Derniere commande appliquee au client : rend l'activation apres paiement idempotente
-- (un webhook rejoue ne prolonge jamais l'abonnement deux fois).
alter table clients add column if not exists derniere_commande_pay text;
