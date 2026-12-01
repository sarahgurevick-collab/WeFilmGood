-- « Film proche » (Sarah, 01/12/2026) : une page du Menu où l'auteur voit,
-- pour chacun de ses projets, les films et séries déjà sortis les plus
-- proches par les mots-clés. Deux cercles : 5 films très proches, 9 moins
-- proches (« il peut y avoir des erreurs »). Préparé pour tous les projets.
-- La page est réservée aux adhérents : sans adhésion, la base ne donne ni
-- titre ni identifiant de film, seulement les mots en commun.
-- Les films que Sarah conseille à la main sous la fiche de lecture
-- (projet_films_a_voir) passent en tête du premier cercle.

-- 1. La rareté des mots parmi les films, gardée pour calculer vite.
create table if not exists public.films_mots_frequences (
  cle text primary key,
  n int not null
);
create table if not exists public.films_mots_etat (
  seul boolean primary key default true check (seul),
  nb_films int not null,
  calcule_le timestamptz not null default now()
);
alter table public.films_mots_frequences enable row level security;
alter table public.films_mots_etat enable row level security;

create or replace function public.rafraichir_frequences_films()
returns int
language plpgsql security definer set search_path = public
as $$
declare v_n int;
begin
  if coalesce(auth.role(), '') <> 'service_role' and not public.is_admin() and current_user <> 'postgres' then
    raise exception 'réservé à l''administration';
  end if;
  delete from films_mots_frequences;
  insert into films_mots_frequences (cle, n)
    select m.cle, count(distinct m.film_id) from films_cnc_mots_cles m where m.cle is not null group by m.cle;
  select count(distinct film_id) into v_n from films_cnc_mots_cles;
  insert into films_mots_etat (seul, nb_films, calcule_le) values (true, v_n, now())
    on conflict (seul) do update set nb_films = excluded.nb_films, calcule_le = now();
  return v_n;
end;
$$;
revoke all on function public.rafraichir_frequences_films() from public, anon, authenticated;
grant execute on function public.rafraichir_frequences_films() to service_role;

-- 2. Les films proches gardés pour chaque projet (projet_films_proches, 0320,
-- existe déjà : ce sont les films que l'auteur cite lui-même).
create table if not exists public.projet_films_orbite (
  project_id uuid not null references public.projects(id) on delete cascade,
  film_id bigint not null references public.films_cnc(id) on delete cascade,
  cercle smallint not null check (cercle in (1, 2)),
  rang smallint not null,
  mots_communs text[] not null default '{}',
  conseille boolean not null default false,
  ajoute_le timestamptz not null default now(),
  -- posé quand un film tout juste entré dans la base rejoint la page : la pastille du Menu
  nouveau_le timestamptz,
  primary key (project_id, film_id)
);
create table if not exists public.projet_films_orbite_etat (
  project_id uuid primary key references public.projects(id) on delete cascade,
  empreinte text not null,
  calcule_le timestamptz not null default now(),
  vu_le timestamptz
);
create index if not exists projet_films_orbite_nouveau on public.projet_films_orbite (project_id) where nouveau_le is not null;
-- Aucune règle de lecture : tout passe par les fonctions ci-dessous.
alter table public.projet_films_orbite enable row level security;
alter table public.projet_films_orbite_etat enable row level security;

-- L'adresse de l'affiche chez TMDB, retrouvée une fois ('' : pas d'affiche).
alter table public.films_cnc add column if not exists affiche_tmdb text;

-- Ce dont dépend la liste d'un projet : ses mots-clés et les films conseillés.
create or replace function public.films_proches_empreinte(p_project uuid)
returns text
language sql stable security definer set search_path = public
as $$
  select md5(
    coalesce((select string_agg(pk.keyword_id || ':' || coalesce(pk.source, ''), ',' order by pk.keyword_id)
                from project_keywords pk where pk.project_id = p_project), '')
    || '|' ||
    coalesce((select string_agg(v.film_id::text, ',' order by v.film_id)
                from projet_films_a_voir v where v.project_id = p_project), ''));
$$;
revoke all on function public.films_proches_empreinte(uuid) from public, anon, authenticated;

-- 3. Le calcul pour un projet. Les mots choisis par l'auteur pèsent double :
-- il voit l'effet de son choix. Un même film présent deux fois dans la base
-- (CNC et TMDB) ne compte qu'une fois.
create or replace function public.calculer_films_proches(p_project uuid)
returns int
language plpgsql security definer set search_path = public
as $$
declare
  v_premier boolean;
  v_nb real;
  v_n int;
begin
  select nb_films into v_nb from films_mots_etat;
  if v_nb is null then
    perform rafraichir_frequences_films();
    select nb_films into v_nb from films_mots_etat;
  end if;
  select not exists (select 1 from projet_films_orbite_etat e where e.project_id = p_project) into v_premier;

  if to_regclass('pg_temp._films_proches_calcul') is null then
    create temp table _films_proches_calcul (
      film_id bigint primary key, cercle smallint, rang smallint, mots text[], conseille boolean
    ) on commit drop;
  else
    truncate _films_proches_calcul;
  end if;

  insert into _films_proches_calcul (film_id, cercle, rang, mots, conseille)
  with demandes as (
    select k.cle_rapprochement as cle, k.cle_mots as mots,
           max(case when pk.source = 'demande_auteur' then 2 else 1 end)::real as coef
      from project_keywords pk join keywords k on k.id = pk.keyword_id
     where pk.project_id = p_project and k.cle_rapprochement is not null and length(k.cle_rapprochement) >= 2
     group by k.cle_rapprochement, k.cle_mots
  ),
  rarete as (
    select d.cle, d.mots, d.coef * power(ln(v_nb / (1 + coalesce(fq.n, 0))), 2)::real as poids, d.coef
      from demandes d left join films_mots_frequences fq on fq.cle = d.cle
  ),
  touches as (
    select m.film_id, d.cle as demande, m.mot, d.poids
      from rarete d join films_cnc_mots_cles m on m.cle = d.cle
    union all
    select m.film_id, d.cle, m.mot, 0.5 * d.poids
      from rarete d join films_cnc_mots_cles m on m.cle_mots @> d.mots and m.cle <> d.cle
    union all
    select m.film_id, d.cle, m.mot, 0.5 * d.coef * power(ln(v_nb / (1 + fq.n)), 2)::real
      from rarete d
      join films_cnc_mots_cles m on m.cle_mots <@ d.mots and m.cle <> d.cle and length(m.cle) >= 4
      join films_mots_frequences fq on fq.cle = m.cle
  ),
  par_demande as (
    select distinct on (t.film_id, t.demande) t.film_id, t.demande, t.mot, t.poids
      from touches t order by t.film_id, t.demande, t.poids desc
  ),
  scores as (
    select p.film_id, sum(p.poids)::real as score, array_agg(p.mot order by p.poids desc) as communs
      from par_demande p group by p.film_id
  ),
  conseilles as (
    select v.film_id, row_number() over (order by v.created_at) as ordre
      from projet_films_a_voir v where v.project_id = p_project
  ),
  candidats as (
    select f.id as film_id, coalesce(s.score, 0) as score, coalesce(s.communs, '{}') as communs,
           c.ordre, coalesce('t' || f.tmdb_id, 'f' || f.id) as oeuvre
      from films_cnc f
      left join scores s on s.film_id = f.id
      left join conseilles c on c.film_id = f.id
     where s.film_id is not null or c.film_id is not null
  ),
  uniques as (
    select distinct on (oeuvre) film_id, score, communs, ordre
      from candidats order by oeuvre, ordre nulls last, score desc, film_id
  ),
  ranges as (
    select u.*, row_number() over (order by u.ordre nulls last, u.score desc, u.film_id) as place
      from uniques u
  )
  select r.film_id,
         case when r.place <= 5 then 1 else 2 end,
         case when r.place <= 5 then r.place else r.place - 5 end,
         r.communs[1:8],
         r.ordre is not null
    from ranges r where r.place <= 14;

  delete from projet_films_orbite p
   where p.project_id = p_project
     and not exists (select 1 from _films_proches_calcul c where c.film_id = p.film_id);

  insert into projet_films_orbite as p (project_id, film_id, cercle, rang, mots_communs, conseille, nouveau_le)
  select p_project, c.film_id, c.cercle, c.rang, c.mots, c.conseille,
         -- un film arrivé dans la base depuis moins de huit jours, sur une page déjà préparée
         case when not v_premier and f.created_at > now() - interval '8 days' then now() end
    from _films_proches_calcul c join films_cnc f on f.id = c.film_id
  on conflict (project_id, film_id) do update
     set cercle = excluded.cercle, rang = excluded.rang,
         mots_communs = excluded.mots_communs, conseille = excluded.conseille;

  insert into projet_films_orbite_etat (project_id, empreinte, calcule_le)
  values (p_project, films_proches_empreinte(p_project), now())
  on conflict (project_id) do update set empreinte = excluded.empreinte, calcule_le = now();

  select count(*) into v_n from _films_proches_calcul;
  return v_n;
end;
$$;
revoke all on function public.calculer_films_proches(uuid) from public, anon, authenticated;
grant execute on function public.calculer_films_proches(uuid) to service_role;

-- Le passage du dimanche : la rareté des mots, puis tous les projets.
create or replace function public.calculer_tous_les_films_proches()
returns int
language plpgsql security definer set search_path = public
as $$
declare v_id uuid; v_n int := 0;
begin
  if coalesce(auth.role(), '') <> 'service_role' and not public.is_admin() and current_user <> 'postgres' then
    raise exception 'réservé à l''administration';
  end if;
  perform rafraichir_frequences_films();
  for v_id in select distinct project_id from project_keywords loop
    perform calculer_films_proches(v_id);
    v_n := v_n + 1;
  end loop;
  return v_n;
end;
$$;
revoke all on function public.calculer_tous_les_films_proches() from public, anon, authenticated;
grant execute on function public.calculer_tous_les_films_proches() to service_role;

-- 4. La page de l'auteur. La liste se refait toute seule si ses mots-clés
-- ont changé depuis le dernier calcul : il voit tout de suite l'effet.
create or replace function public.mes_films_proches(p_project uuid)
returns jsonb
language plpgsql security definer set search_path = public
as $$
declare
  v_owner uuid;
  v_adherent boolean;
  v_etat public.projet_films_orbite_etat;
  v_films jsonb;
begin
  select owner_id into v_owner from projects where id = p_project;
  if not found or auth.uid() is null or not (public.is_admin() or v_owner = auth.uid()) then
    return null;
  end if;
  select * into v_etat from projet_films_orbite_etat where project_id = p_project;
  if not found or v_etat.empreinte is distinct from films_proches_empreinte(p_project) then
    perform calculer_films_proches(p_project);
  end if;
  v_adherent := public.is_admin() or public.a_une_adhesion_active(auth.uid());

  select coalesce(jsonb_agg(
           jsonb_build_object(
             'cercle', p.cercle, 'rang', p.rang, 'mots_communs', to_jsonb(p.mots_communs),
             'conseille', p.conseille,
             -- change avec le film : renouvelle l'affiche sans dire quel film c'est
             'cle', substr(md5(p.film_id::text || p_project::text), 1, 10),
             'nouveau', p.nouveau_le is not null and p.nouveau_le > coalesce(v_etat.vu_le, '-infinity'),
             'affiche', coalesce(f.tmdb_id::text, f.brut->>'tmdb') is not null and f.affiche_tmdb is distinct from '')
           || case when v_adherent then jsonb_build_object(
                'film_id', f.id, 'titre', coalesce(f.titre_affiche, f.titre),
                'annee', coalesce(f.annee_sortie, f.annee_agrement), 'realisateur', f.realisateur,
                'serie', f.source = 'tmdb-serie', 'resume', f.resume,
                'commentaire', (select v.commentaire from projet_films_a_voir v
                                 where v.project_id = p_project and v.film_id = f.id))
              else '{}'::jsonb end
           order by p.cercle, p.rang), '[]'::jsonb)
    into v_films
    from projet_films_orbite p join films_cnc f on f.id = p.film_id
   where p.project_id = p_project;

  return jsonb_build_object('adherent', v_adherent, 'films', v_films,
                            'mots', (select count(*) from project_keywords pk where pk.project_id = p_project));
end;
$$;
revoke all on function public.mes_films_proches(uuid) from public, anon;
grant execute on function public.mes_films_proches(uuid) to authenticated;

-- La pastille s'éteint quand l'auteur a ouvert la page de ce projet.
create or replace function public.films_proches_vus(p_project uuid)
returns void
language sql security definer set search_path = public
as $$
  update projet_films_orbite_etat e set vu_le = now()
   where e.project_id = p_project
     and exists (select 1 from projects p where p.id = p_project and p.owner_id = auth.uid());
$$;
revoke all on function public.films_proches_vus(uuid) from public, anon;
grant execute on function public.films_proches_vus(uuid) to authenticated;

-- Pour le Menu : null si le membre n'a aucun projet (pas d'entrée), sinon le
-- nombre de ses projets où un film nouveau est arrivé depuis sa dernière visite.
create or replace function public.mes_films_proches_nouveaux()
returns int
language sql stable security definer set search_path = public
as $$
  select case when not exists (select 1 from projects p where p.owner_id = auth.uid()) then null
  else (
    select count(distinct p.id)::int
      from projects p
      join projet_films_orbite fp on fp.project_id = p.id and fp.nouveau_le is not null
      left join projet_films_orbite_etat e on e.project_id = p.id
     where p.owner_id = auth.uid() and fp.nouveau_le > coalesce(e.vu_le, '-infinity')
  ) end;
$$;
revoke all on function public.mes_films_proches_nouveaux() from public, anon;
grant execute on function public.mes_films_proches_nouveaux() to authenticated;

notify pgrst, 'reload schema';
