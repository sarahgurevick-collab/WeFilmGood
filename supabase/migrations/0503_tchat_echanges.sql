-- Les questions posées à Mira et ses réponses, pour que Sarah les lise
-- (25/12/2026 : « ce qui m'intéresse c'est de lire les questions posées et ce
-- que Mira répond, comme cela je détecte les erreurs et surtout avec les
-- questions, je peux améliorer ma communication »).
--
-- Jusqu'ici rien n'était gardé : l'historique commence à cette date. Une
-- ligne par question, avec la réponse complète. Pour un visiteur sans compte,
-- rien qui l'identifie (ni adresse IP ni email). Seule l'administration lit ;
-- le site écrit avec sa clé de service.
create table if not exists public.assistant_echanges (
  id bigint generated always as identity primary key,
  created_at timestamptz not null default now(),
  profile_id uuid references public.profiles(id) on delete set null,
  visiteur boolean not null default false,
  question text not null,
  reponse text not null default ''
);

create index if not exists assistant_echanges_date_idx on public.assistant_echanges (created_at desc);

alter table public.assistant_echanges enable row level security;

drop policy if exists "administration seule" on public.assistant_echanges;
create policy "administration seule" on public.assistant_echanges
  for select using (public.is_admin());

notify pgrst, 'reload schema';
