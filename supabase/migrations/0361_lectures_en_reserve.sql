-- Les lectures déjà payées ailleurs (Sarah, 03/12/2026) : un talent a payé
-- son dépôt sur WFG 1, mais n'a pas pu déposer avant la fermeture. Il ne
-- repaie pas sur WFG 2 : une lecture l'attend ici, « en réserve ». Quand il
-- appuie sur « Envoyer » dans l'onglet Documents, son projet part à la
-- lecture sans passer par HelloAsso, et la réserve est marquée utilisée.
-- Une ligne = une lecture. Posée par l'administration (serveur) seulement.
create table if not exists public.lectures_en_reserve (
  id                 uuid primary key default gen_random_uuid(),
  profile_id         uuid not null references public.profiles(id) on delete cascade,
  -- D'où vient cette lecture, pour l'administration (ex. « abonnement WFG 1 »).
  motif              text not null,
  -- La référence du paiement d'origine (ex. le numéro PayPal), si on l'a.
  reference          text,
  cree_le            timestamptz not null default now(),
  utilisee_le        timestamptz,
  lecture_demande_id uuid references public.lecture_demandes(id) on delete set null
);
create index if not exists lectures_en_reserve_libres
  on public.lectures_en_reserve (profile_id) where utilisee_le is null;

alter table public.lectures_en_reserve enable row level security;

-- Le talent voit sa propre réserve (l'écran Documents s'en sert pour ne pas
-- afficher de prix) ; l'administration voit tout. Personne n'écrit depuis le
-- site : aucune règle d'écriture.
drop policy if exists "sa réserve de lectures et l'admin" on public.lectures_en_reserve;
create policy "sa réserve de lectures et l'admin" on public.lectures_en_reserve
  for select using (profile_id = auth.uid() or public.is_admin());

grant select on public.lectures_en_reserve to authenticated;
