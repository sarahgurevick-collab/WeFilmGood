-- Aucun mot-clé ne peut porter le nom d'une sélection de la Maison
-- (09/12/2026, Sarah : « aucun auteur ne doit pouvoir utiliser ce mot clé,
-- bien entendu. De toutes les façons il y a le ribbon rouge »). Seule
-- l'administration inscrit une sélection, dans project_selections ; un
-- mot-clé « Cannes 2026 » ferait sortir dans le Finder un projet qui n'a
-- pas été sélectionné (cas de HORS COMPETITION).
--
-- Un nom de sélection : le libellé d'une sélection inscrite, ou une famille
-- de sélections suivie d'une année (pour les années à venir), sans tenir
-- compte des accents, majuscules, espaces et tirets. « Cannes »,
-- « Festival de Cannes » ou « Clermont-Ferrand » seuls restent permis :
-- ce sont des lieux de l'histoire.
create or replace function public.est_nom_de_selection(p_label text)
returns boolean
language sql
stable
set search_path to 'public'
as $$
  with n as (select regexp_replace(lower(public.sans_accent(p_label)), '[^a-z0-9]', '', 'g') as c)
  select n.c <> '' and (
    n.c ~ '^(cannes|clermont|clermontferrand|pcdv|seriemania|satis|satisvr|nuitblanchedescenario|nuitblanchedusc?enario|femi|maisonbleue|museawards?|cinephilia|valence|festivalinternationaldevalence[a-z]*)(19|20)[0-9]{2}$'
    or exists (select 1 from public.project_selections s
                where regexp_replace(lower(public.sans_accent(s.libelle)), '[^a-z0-9]', '', 'g') = n.c)
  )
  from n
$$;

-- Le lien est ignoré sans bruit, comme refuser_selection_exclue (0199) :
-- l'auteur, l'IA ou une reprise ne peuvent pas poser ce mot.
create or replace function public.refuser_mot_cle_de_selection()
returns trigger
language plpgsql
set search_path to 'public'
as $$
begin
  if public.est_nom_de_selection((select k.label_fr from public.keywords k where k.id = new.keyword_id)) then
    return null;
  end if;
  return new;
end
$$;

drop trigger if exists refuser_mot_cle_de_selection on public.project_keywords;
create trigger refuser_mot_cle_de_selection
  before insert or update on public.project_keywords
  for each row execute function public.refuser_mot_cle_de_selection();

drop trigger if exists refuser_mot_cle_de_selection on public.profile_keywords;
create trigger refuser_mot_cle_de_selection
  before insert or update on public.profile_keywords
  for each row execute function public.refuser_mot_cle_de_selection();

drop trigger if exists refuser_mot_cle_de_selection on public.character_keywords;
create trigger refuser_mot_cle_de_selection
  before insert or update on public.character_keywords
  for each row execute function public.refuser_mot_cle_de_selection();

-- Le seul mot de ce genre au 09/12 : « cannes 2026 » (id 4131), sur six
-- projets (cinq vraiment sélectionnés, qui gardent leur sélection et leur
-- bandeau, et HORS COMPETITION, qui ne l'est pas). Sauvegarde :
-- ~/imports/mot-cle-cannes-2026-avant-suppression-09-12-2026.txt.
-- (Comparaison faite une seule fois : la fonction appelée sur chacun des
-- quelque 200 000 mots-clés prenait plusieurs minutes.)
with sel as (
  select distinct regexp_replace(lower(public.sans_accent(libelle)), '[^a-z0-9]', '', 'g') as c
    from public.project_selections
)
delete from public.keywords k
 where k.cle ~ '[0-9]{4}'
   and (regexp_replace(k.cle, '[^a-z0-9]', '', 'g') in (select c from sel)
        or regexp_replace(k.cle, '[^a-z0-9]', '', 'g') ~ '^(cannes|clermont|clermontferrand|pcdv|seriemania|satis|satisvr|nuitblanchedescenario|nuitblanchedusc?enario|femi|maisonbleue|museawards?|cinephilia|valence|festivalinternationaldevalence[a-z]*)(19|20)[0-9]{2}$');
