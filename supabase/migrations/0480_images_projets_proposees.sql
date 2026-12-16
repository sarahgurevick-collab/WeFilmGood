-- Photos proposées pour les projets sans image (Sarah, 15/12/2026 :
-- « Comme tu as fait avec les portraits pour les personnages »).
-- Une ligne par projet : les mots-clés, la recherche pour Pexels, et
-- jusqu'à trois photos à cliquer dans l'administration.
-- Aucune règle d'accès : lue et écrite avec la seule clé de service.
create table if not exists public.images_projets_proposees (
  project_id uuid primary key references public.projects(id) on delete cascade,
  mots text not null,
  recherche text not null,
  -- [{ "chemin": "propositions/…", "source_id": 123, "page": "https://pixabay.com/…" }]
  photos jsonb not null default '[]'::jsonb,
  cree_le timestamptz not null default now()
);
alter table public.images_projets_proposees enable row level security;
revoke all on public.images_projets_proposees from anon, authenticated;
grant all on public.images_projets_proposees to service_role;
notify pgrst, 'reload schema';
