-- =====================================================================
-- PiloBrain Cabinet OS (lot 14) - connexion Meta (Facebook / Instagram / Messenger) et import externe de signaux.
-- Additive et idempotente. Ne touche pas a l'immobilier. Depend de 88_cabinet_signaux.sql.
-- =====================================================================

-- Origine d'un signal : saisi a la main, recu de Meta, ou importe par un outil externe
alter table signaux_sociaux add column if not exists saisie text not null default 'manuel';
do $$ begin
  alter table signaux_sociaux add constraint signaux_saisie_check check (saisie in ('manuel','meta','externe'));
exception when duplicate_object then null; end $$;

-- Connexions du cabinet. Contient des jetons (chiffres cote serveur) : RLS activee SANS aucune policy,
-- donc inaccessible depuis le navigateur ; seules les routes serveur (cle service) y accedent.
create table if not exists connexions_sociales (
  client_id uuid primary key references clients(id) on delete cascade,
  -- import externe (option B) : on ne garde que l'empreinte du jeton
  webhook_token_hash text unique,
  webhook_token_cree_le timestamptz,
  -- Meta
  meta_etat text not null default 'deconnecte' check (meta_etat in ('deconnecte','page_a_choisir','connecte')),
  oauth_state text,
  meta_user_token text,            -- chiffre, temporaire (le temps de choisir la page)
  meta_page_id text unique,
  meta_page_nom text,
  meta_page_token text,            -- chiffre
  meta_instagram_id text unique,
  meta_connecte_le timestamptz,
  updated_at timestamptz not null default now()
);
alter table connexions_sociales enable row level security;
create index if not exists idx_connexions_page on connexions_sociales(meta_page_id);
create index if not exists idx_connexions_ig on connexions_sociales(meta_instagram_id);
