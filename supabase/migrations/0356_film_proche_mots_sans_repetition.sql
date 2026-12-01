-- Film proche (Sarah, 01/12/2026) : un mot en commun ne s'affiche plus
-- plusieurs fois (« comédie, comédie, comédie »). Le classement ne change pas.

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
  -- un même mot du film peut répondre à plusieurs mots du projet (« comédie »
  -- pour « comédie romantique » et « comédie noire ») : il compte pour chacun,
  -- mais ne s'affiche qu'une fois
  mots_film as (
    select p.film_id, p.mot, max(p.poids) as poids, sum(p.poids) as total
      from par_demande p group by p.film_id, p.mot
  ),
  scores as (
    select m.film_id, sum(m.total)::real as score, array_agg(m.mot order by m.poids desc, m.mot) as communs
      from mots_film m group by m.film_id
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

-- Les listes déjà calculées : les répétitions sont retirées sur place, sans
-- refaire le calcul (il se refait chaque dimanche).
update projet_films_orbite p
   set mots_communs = (select coalesce(array_agg(x.mot order by x.pos), '{}')
                         from (select mot, min(pos) as pos
                                 from unnest(p.mots_communs) with ordinality as u(mot, pos)
                                group by mot) x)
 where cardinality(p.mots_communs) <> (select count(distinct mot) from unnest(p.mots_communs) as mot);
