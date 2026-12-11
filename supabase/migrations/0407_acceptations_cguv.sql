-- La case « J'accepte les CGUV … je renonce à mon délai de rétractation »
-- cochée avant chaque paiement (11/12, Sarah : « Oui, fais-la ») : on garde
-- qui l'a cochée, pour quoi, quand, et quelle version des CGUV était en ligne.
create table if not exists public.acceptations_cguv (
  id uuid primary key default gen_random_uuid(),
  profile_id uuid references public.profiles(id) on delete set null,
  quoi text not null,            -- adhesion, soleils, adhesion_soleils, lecture
  reference uuid,                -- la ligne payée (memberships, soleils_achats, lecture_demandes)
  version_cguv timestamptz,      -- legal_documents.updated_at au moment de l'acceptation
  acceptee_le timestamptz not null default now()
);
create index if not exists acceptations_cguv_profil on public.acceptations_cguv(profile_id);
alter table public.acceptations_cguv enable row level security;
-- Aucune règle : seul le serveur (clé service) lit et écrit.
