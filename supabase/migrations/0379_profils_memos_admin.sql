-- Mémo de l'administration sur un profil, lu dans /admin/membres sous le nom
-- (07/12/2026). Premier usage : les membres sans doute décédés, que Sarah
-- ne veut pas supprimer et traitera plus tard — « Peux-tu mettre un mémo en
-- cas de décès. Je m'en occuperai plus tard ».
create table if not exists public.profils_memos_admin (
  profile_id uuid primary key references public.profiles(id) on delete cascade,
  memo text not null,
  updated_at timestamptz not null default now()
);
alter table public.profils_memos_admin enable row level security;
drop policy if exists "memo_profil_admin" on public.profils_memos_admin;
create policy "memo_profil_admin" on public.profils_memos_admin
  for all to authenticated using (public.is_admin()) with check (public.is_admin());
revoke all on public.profils_memos_admin from anon;

-- Les premiers mémos ont été posés directement dans la base (données
-- personnelles : pas dans le dépôt).
