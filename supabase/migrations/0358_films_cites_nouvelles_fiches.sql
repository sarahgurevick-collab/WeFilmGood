-- Films et réalisateurs cités par les lecteurs dans les fiches de WFG 2
-- (Sarah, 02/12/2026). Les fiches de WFG 1 ont été lues le 22/11 (0313) ;
-- les nouvelles le sont toutes seules, dix minutes au plus après leur dépôt,
-- par scripts/reperer-films-cites.py (sur le serveur, sans rien envoyer du
-- texte au-dehors : la fiche est confidentielle). Tout arrive dans le panneau
-- « Films à voir » de l'administration ; l'auteur ne voit rien de plus.
alter table public.reading_reports add column if not exists films_reperes_le timestamptz;

-- « Tu peux garder en mémoire ce paramètre » : le réalisateur cité, même
-- sans film (« un côté Scorsese »). Pas tous ses films : seulement son nom.
create table if not exists public.realisateurs_cites (
  project_id uuid not null references public.projects(id) on delete cascade,
  realisateur text not null,
  extrait text,
  created_at timestamptz not null default now(),
  primary key (project_id, realisateur)
);
alter table public.realisateurs_cites enable row level security;
drop policy if exists "realisateurs_cites : administration" on public.realisateurs_cites;
create policy "realisateurs_cites : administration" on public.realisateurs_cites to authenticated
  using (public.is_admin()) with check (public.is_admin());
