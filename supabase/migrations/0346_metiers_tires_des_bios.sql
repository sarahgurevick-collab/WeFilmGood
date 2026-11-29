-- 29/11/2026, Sarah : « Je pense que tu peux aussi facilement trouver avec
-- la bio sur WFG les métiers associés. Si tu te trompes ce n'est pas grave. »
-- Les métiers ajoutés d'après les bios sont gardés ici avec la phrase qui
-- les prouve : pour savoir d'où vient un métier, et pouvoir tout retirer
-- d'un coup. Aucun métier n'est enlevé, on n'en ajoute que.
create table if not exists public.metiers_tires_des_bios (
  profile_id uuid not null references public.profiles(id) on delete cascade,
  role_slug text not null,
  phrase text,
  ajoute_le timestamptz not null default now(),
  primary key (profile_id, role_slug)
);
alter table public.metiers_tires_des_bios enable row level security;
