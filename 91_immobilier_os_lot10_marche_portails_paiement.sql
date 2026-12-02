-- 91 : Real Estate OS - lot 10 : flux de marche automatique (n°37, 51, 74, O29), suivi des portails (n°76, O31),
-- paiement en ligne : remboursement, annulation, paiement echelonne (O92). Idempotent. Tables ecrites par le serveur uniquement.

-- 1) Flux de marche : URL d'un fichier CSV ouvert (source obligatoire), relu automatiquement par le cron quotidien
create table if not exists re_market_feeds (
  id uuid primary key default gen_random_uuid(),
  client_id uuid not null references clients(id) on delete cascade,
  source text not null check (length(trim(source)) > 1),
  url text not null check (url ~* '^https://'),
  frequency text not null default 'weekly' check (frequency in ('daily','weekly','monthly')),
  last_run timestamptz,
  last_status text,
  last_rows int,
  created_by text,
  created_at timestamptz not null default now()
);
alter table re_market_feeds enable row level security;
create index if not exists idx_re_market_feeds_client on re_market_feeds(client_id);
alter table re_market_data add column if not exists feed_id uuid;
create index if not exists idx_re_market_feed on re_market_data(client_id, feed_id);

-- 2) Portails immobiliers : suivi de publication par bien et par portail (aucune publication automatique : necessite l'accord du portail)
create table if not exists re_portal_listings (
  id uuid primary key default gen_random_uuid(),
  client_id uuid not null references clients(id) on delete cascade,
  property_id uuid not null references re_properties(id) on delete cascade,
  portal text not null check (portal in ('property_finder','bayut','dubizzle','other')),
  status text not null default 'ready' check (status in ('ready','published','removed')),
  listing_ref text,
  listing_url text,
  published_at date,
  notes text,
  updated_by text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (client_id, property_id, portal)
);
alter table re_portal_listings enable row level security;

-- 3) Paiement : echeances (statut « scheduled »), annulation, remboursements
alter table re_payments drop constraint if exists re_payments_status_check;
alter table re_payments add constraint re_payments_status_check check (status in ('pending','paid','failed','cancelled','expired','scheduled'));
alter table re_payments add column if not exists plan_id uuid;
alter table re_payments add column if not exists due_date date;
alter table re_payments add column if not exists installment_no int;
alter table re_payments add column if not exists installments_total int;
alter table re_payments add column if not exists cancelled_at timestamptz;
create index if not exists idx_re_payments_plan on re_payments(client_id, plan_id);

create table if not exists re_payment_refunds (
  id uuid primary key default gen_random_uuid(),
  client_id uuid not null references clients(id) on delete cascade,
  payment_id uuid not null references re_payments(id) on delete cascade,
  amount numeric(14,2) not null check (amount > 0),
  comment text,
  provider_refund_id text,
  provider_reference text,
  status text not null default 'requested' check (status in ('requested','done','failed')),
  created_by text,
  created_at timestamptz not null default now()
);
alter table re_payment_refunds enable row level security;
create index if not exists idx_re_refunds_payment on re_payment_refunds(client_id, payment_id);
