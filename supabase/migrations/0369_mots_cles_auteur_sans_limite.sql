-- =====================================================================
-- Plus de limite au nombre de mots-clés de l'auteur (05/12/2026, Sarah :
-- « Je trouve cela idiot. Prends les tous. C'est assez rare que cela
-- arrive. Ne garde pas cette limite. On verra à l'utilisation s'il y a des
-- abus »). Remplace la règle du 07/11 (« Limite à 10 par catégorie ») :
-- ni dix par thème, ni quarante en tout.
--
-- Tous les mots de WFG 1 restés à part pour cette raison passent dans la
-- ligne « Mots-clés » des auteurs (sauf ceux qui attendent la page
-- « Mots à corriger »).
-- =====================================================================

create or replace function public.poser_mots_cles_auteur(p_project uuid, p_mots text[], p_themes text[] default null)
returns text[]
language plpgsql
security definer
set search_path = public, extensions
as $fn$
declare
  v_ids bigint[];
  v_themes text[];
begin
  if not (public.is_admin() or exists (select 1 from public.projects where id = p_project and owner_id = auth.uid())) then
    raise exception 'Réservé à l''auteur de la fiche';
  end if;

  select coalesce(array_agg(id order by rang), '{}'), coalesce(array_agg(theme order by rang), '{}')
    into v_ids, v_themes
  from (
    select distinct on (k.id) k.id, o.n as rang,
           case when p_themes[o.n] in ('styles', 'sujets', 'univers') then p_themes[o.n] end as theme
    from unnest(coalesce(p_mots, '{}')) with ordinality o(m, n)
    join public.keywords k
      on k.slug = btrim(regexp_replace(lower(public.sans_accent(btrim(o.m))), '[^a-z0-9]+', '_', 'g'), '_')
    where public.mot_cle_proposable(k.id)
       or exists (select 1 from public.project_keywords pk
                   where pk.project_id = p_project and pk.keyword_id = k.id and pk.source = 'demande_auteur')
    order by k.id, o.n
  ) x;

  delete from public.project_keywords
   where project_id = p_project and source = 'demande_auteur' and not (keyword_id = any (v_ids));

  insert into public.project_keywords (project_id, keyword_id, source, theme_auteur)
  select p_project, u.id, 'demande_auteur', u.theme
  from unnest(v_ids, v_themes) u(id, theme)
  on conflict (project_id, keyword_id) do update set source = 'demande_auteur', theme_auteur = excluded.theme_auteur;

  return array(select k.label_fr from unnest(v_ids) with ordinality u(id, n) join public.keywords k on k.id = u.id order by u.n);
end;
$fn$;
revoke all on function public.poser_mots_cles_auteur(uuid, text[], text[]) from public, anon;
grant execute on function public.poser_mots_cles_auteur(uuid, text[], text[]) to authenticated, service_role;


create or replace function public.passer_mots_wfg1_a_l_auteur(p_keyword bigint default null)
returns integer
language plpgsql
security definer
set search_path = public
as $fn$
declare
  v_n integer;
begin
  with frequence as (
    select keyword_id, count(*) n from public.project_keywords where source = 'wfg1' group by 1
  ),
  candidats as (
    select pk.project_id, pk.keyword_id, k.theme,
           row_number() over (partition by pk.project_id, k.theme order by f.n desc, k.id) as rang
    from public.project_keywords pk
    join public.keywords k on k.id = pk.keyword_id
    join frequence f on f.keyword_id = pk.keyword_id
    where pk.source = 'wfg1'
      and k.theme in ('styles', 'sujets', 'univers')
      and not exists (select 1 from public.mots_wfg1_a_corriger c where c.keyword_id = k.id and c.traite_le is null)
      and (p_keyword is null or k.id = p_keyword)
  ),
  choisis as (
    select project_id, keyword_id, theme from candidats
  )
  update public.project_keywords pk
     set source = 'demande_auteur', theme_auteur = ch.theme
    from choisis ch
   where pk.project_id = ch.project_id and pk.keyword_id = ch.keyword_id and pk.source = 'wfg1';
  get diagnostics v_n = row_count;
  return v_n;
end;
$fn$;
revoke all on function public.passer_mots_wfg1_a_l_auteur(bigint) from public, anon, authenticated;



select public.passer_mots_wfg1_a_l_auteur();

notify pgrst, 'reload schema';
