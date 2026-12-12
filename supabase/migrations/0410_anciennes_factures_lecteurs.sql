-- =====================================================================
-- Anciennes factures des lecteurs (12/12/2026, Sarah).
--
-- Avant WFG 2, les lecteurs envoyaient leur facture (PDF, Word, photo) et
-- Sarah la rangeait dans un Drive, avec un tableur de liens par année.
-- On les garde ici pour la comptabilité : le document d'origine, le
-- lecteur et le mois. Administration UNIQUEMENT.
--
-- Rien à voir avec reader_invoices (les factures établies sur WFG 2) :
-- ici il n'y a ni fiches ni montant, seulement une pièce à conserver.
-- =====================================================================

insert into storage.buckets (id, name, public)
values ('factures-lecteurs', 'factures-lecteurs', false)
on conflict (id) do nothing;

create policy "factures-lecteurs : administration"
  on storage.objects for all
  using (bucket_id = 'factures-lecteurs' and public.is_admin())
  with check (bucket_id = 'factures-lecteurs' and public.is_admin());

create table if not exists public.anciennes_factures_lecteurs (
  id uuid primary key default gen_random_uuid(),
  -- Le nom du lecteur tel que Sarah l'écrit ; reader_id quand son profil
  -- WFG 2 est connu sans doute possible.
  lecteur text,
  reader_id uuid references public.profiles(id) on delete set null,
  -- Le mois de la facture (dans le tableur : l'onglet et la colonne).
  annee integer,
  mois integer check (mois between 1 and 12),
  -- Le document d'origine, dans le bucket factures-lecteurs.
  fichier text not null,
  fichier_nom text not null,
  -- Empreinte du document : le même fichier ne se range pas deux fois.
  empreinte text not null unique,
  ajoutee_le timestamptz not null default now()
);
comment on table public.anciennes_factures_lecteurs is 'Factures des lecteurs d''avant WFG 2 (documents d''origine), administration seulement (12/12/2026).';

alter table public.anciennes_factures_lecteurs enable row level security;
revoke all on public.anciennes_factures_lecteurs from anon, authenticated;
create policy "anciennes_factures_lecteurs : administration" on public.anciennes_factures_lecteurs
  for all using (public.is_admin()) with check (public.is_admin());
grant select, insert, update, delete on public.anciennes_factures_lecteurs to authenticated;
