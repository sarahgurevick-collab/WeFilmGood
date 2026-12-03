-- La carte postale (Sarah, 03/12/2026) : le porteur envoie le lien de
-- partage de son projet par email, sans sortir du site. Chaque envoi est
-- noté ici : c'est ce qui permet le plafond de dix par jour, et de savoir
-- à qui un projet a été envoyé. Le mot personnel n'est pas gardé.
-- Écrite et lue par le serveur seulement (aucune règle : rien pour les membres).
create table if not exists public.partage_envois (
  id            uuid primary key default gen_random_uuid(),
  project_id    uuid not null references public.projects(id) on delete cascade,
  expediteur_id uuid not null references public.profiles(id) on delete cascade,
  email         text not null,
  prenom        text not null,
  envoye_le     timestamptz not null default now()
);
create index if not exists partage_envois_expediteur on public.partage_envois (expediteur_id, envoye_le desc);
alter table public.partage_envois enable row level security;
