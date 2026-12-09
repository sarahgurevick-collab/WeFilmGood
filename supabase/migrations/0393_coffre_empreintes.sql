-- Le coffre des PDF (09/12/2026, Sarah : « Oui, les deux » — l'empreinte
-- datée et le chiffrement).
--
-- L'empreinte est un code calculé sur le fichier tel que l'auteur l'a déposé
-- (SHA-256). Deux fichiers différents, même d'une virgule, n'ont pas la même.
-- Gardée avec sa date, elle permet d'attester, en cas de litige, que ce
-- fichier exact était chez nous à cette date.
--
-- La table ne s'efface jamais avec le fichier ni avec le projet : un scénario
-- remplacé ou un projet supprimé garde sa ligne. C'est pourquoi elle ne tient
-- à aucune autre table par une clé.
--
-- depose_le  : la date notée au dépôt (project_files.uploaded_at).
-- constate_le : le moment où l'empreinte a été calculée. Pour un dépôt fait
--   après le 09/12/2026, c'est le dépôt lui-même. Pour les fichiers déjà là
--   (dont tout WFG 1, repris à partir du 26/09/2026), c'est le jour du
--   calcul : l'attestation ne peut pas remonter plus haut.
create table if not exists public.coffre_empreintes (
  id            bigint generated always as identity primary key,
  project_id    uuid not null,
  owner_id      uuid,
  titre         text,
  kind          text not null,
  storage_path  text not null,
  original_name text,
  taille        bigint not null,
  empreinte     text not null check (empreinte ~ '^[0-9a-f]{64}$'),
  depose_le     timestamptz not null,
  constate_le   timestamptz not null default now(),
  unique (storage_path, empreinte)
);

create index if not exists coffre_empreintes_projet_idx on public.coffre_empreintes (project_id);
create index if not exists coffre_empreintes_empreinte_idx on public.coffre_empreintes (empreinte);

comment on table public.coffre_empreintes is
  'Empreinte datée de chaque PDF déposé (scénarios et documents). Jamais effacée. Serveur et administration seulement.';

-- Personne ne lit ni n'écrit ici depuis le site : seul le serveur (clé de
-- service) y pose une ligne, et l'administration la lit.
alter table public.coffre_empreintes enable row level security;

drop policy if exists "l'administration lit les empreintes" on public.coffre_empreintes;
create policy "l'administration lit les empreintes" on public.coffre_empreintes
  for select using (public.is_admin());

revoke all on public.coffre_empreintes from anon, authenticated;
grant select on public.coffre_empreintes to authenticated;
