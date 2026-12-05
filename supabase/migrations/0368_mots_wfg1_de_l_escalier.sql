-- =====================================================================
-- Les mots de l'escalier venus de WFG 1 entrent aussi dans la ligne
-- « Mots-clés » des auteurs (05/12/2026, Sarah : « Ajoute aussi les mots
-- de l'escalier. Mais il n'y a plus d'escalier ? »). Sur Mes projets, le
-- genre se choisit dans une simple liste des 7 familles depuis le 04/12 :
-- les sous-genres (drame social, polar, fantastique…) n'ont plus d'autre
-- place pour l'auteur. 0367 les laissait à part.
-- =====================================================================

update public.keywords k set theme = v.theme
from (values
  ('drame social', 'styles'),
  ('drame familial', 'styles'),
  ('fantastique', 'styles'),
  ('thriller psychologique', 'styles'),
  ('suspense', 'styles'),
  ('comédie absurde', 'styles'),
  ('passage à l''âge adulte', 'sujets'),
  ('comédie noire', 'styles'),
  ('comédie sociale', 'styles'),
  ('mystère', 'styles'),
  ('drame historique', 'styles'),
  ('dystopie', 'styles'),
  ('historique', 'univers'),
  ('film familial', 'styles'),
  ('drame romantique', 'styles'),
  ('tragedie', 'styles'),
  ('réalisme magique', 'styles'),
  ('policier', 'styles'),
  ('polar', 'styles'),
  ('comédie populaire', 'styles'),
  ('conte', 'styles'),
  ('burlesque', 'styles'),
  ('Film Musical', 'styles'),
  ('mélodrame', 'styles'),
  ('opera', 'univers'),
  ('concert', 'univers')
) v(label, theme)
where k.label_fr = v.label and k.theme is null
  and exists (select 1 from public.project_keywords pk where pk.keyword_id = k.id and pk.source = 'wfg1');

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
  places as (
    select c.*, (select count(*) from public.project_keywords d
                  where d.project_id = c.project_id and d.source = 'demande_auteur' and d.theme_auteur = c.theme) as deja
    from candidats c
  ),
  choisis as (
    select project_id, keyword_id, theme from places
    where deja + rang <= 10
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
