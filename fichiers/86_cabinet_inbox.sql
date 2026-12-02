-- =====================================================================
-- PiloBrain Cabinet OS (lot 3) - boite de reception unifiee.
-- Additive et idempotente. Ne modifie pas messages_recus (alimentee par
-- les webhooks e-mail / WhatsApp) : cette table contient les messages
-- SORTANTS de tous les canaux et les messages ENTRANTS saisis a la main
-- (LinkedIn, Facebook Messenger, SMS). Ne touche pas a l'immobilier.
-- =====================================================================
create table if not exists conversation_messages (
  id uuid primary key default gen_random_uuid(),
  client_id uuid not null references clients(id) on delete cascade,
  target_id uuid references targets(id) on delete set null,
  canal text not null check (canal in ('whatsapp','email','linkedin','facebook','sms')),
  direction text not null check (direction in ('entrant','sortant')),
  contenu text not null,
  lu boolean not null default true,
  auteur_id uuid references client_users(id) on delete set null,
  cree_manuellement boolean not null default false,
  created_at timestamptz not null default now()
);

create index if not exists idx_conversation_messages_client on conversation_messages(client_id, created_at desc);
create index if not exists idx_conversation_messages_target on conversation_messages(target_id);

alter table conversation_messages enable row level security;

drop policy if exists "conversation_messages_select" on conversation_messages;
create policy "conversation_messages_select" on conversation_messages
  for select using (client_id = public.get_my_client_id());
drop policy if exists "conversation_messages_insert" on conversation_messages;
create policy "conversation_messages_insert" on conversation_messages
  for insert with check (client_id = public.get_my_client_id());
drop policy if exists "conversation_messages_update" on conversation_messages;
create policy "conversation_messages_update" on conversation_messages
  for update using (client_id = public.get_my_client_id()) with check (client_id = public.get_my_client_id());
drop policy if exists "conversation_messages_delete" on conversation_messages;
create policy "conversation_messages_delete" on conversation_messages
  for delete using (client_id = public.get_my_client_id());
