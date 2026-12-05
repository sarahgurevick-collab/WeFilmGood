-- =====================================================================
-- Les mots-clés de WFG 1 dans la ligne « Mots-clés » de l'auteur
-- (05/12/2026, Sarah : « Oui, mets les anciens mots de WFG 1 dans la
-- ligne », « Il les faudrait tous », « Si tu en trouves de mal
-- orthographié, tu les mets dans une page »).
--
-- Jusqu'ici ces mots (source 'wfg1', 31 000 liens sur 5 000 fiches)
-- servaient à la recherche mais l'auteur ne les voyait pas : sa ligne
-- paraissait vide, et ils ne comptaient pas pour le Match.
--
-- 1. Les 233 mots de WFG 1 qui n'avaient pas de thème en reçoivent un
--    (classés à la main) ; 43 d'entre eux semblent mal écrits : ils vont
--    dans la table mots_wfg1_a_corriger, avec une correction proposée,
--    et attendent la page d'administration « Mots à corriger ».
-- 2. Les mots de l'escalier (genres et sous-genres : drame social,
--    fantastique…) restent à part, comme pour tout mot choisi par
--    l'auteur (règle du 07/11).
-- 3. Dix mots au plus par thème et par fiche (règle du 07/11) : les plus
--    courants d'abord ; les autres restent en 'wfg1' et servent toujours
--    à la recherche. Rien n'est effacé.
-- =====================================================================

create table if not exists public.mots_wfg1_a_corriger (
  keyword_id bigint primary key references public.keywords(id) on delete cascade,
  theme text not null check (theme in ('styles', 'sujets', 'univers')),
  correction text not null,
  traite_le timestamptz
);
alter table public.mots_wfg1_a_corriger enable row level security;
revoke all on public.mots_wfg1_a_corriger from anon, public, authenticated;

update public.keywords k set theme = v.theme
from (values
  (4009, 'sujets'),
  (4307, 'sujets'),
  (4660, 'sujets'),
  (4347, 'sujets'),
  (4364, 'styles'),
  (4014, 'univers'),
  (4743, 'sujets'),
  (4402, 'sujets'),
  (4008, 'univers'),
  (4313, 'univers'),
  (4556, 'univers'),
  (4641, 'sujets'),
  (4559, 'styles'),
  (1658, 'univers'),
  (4448, 'sujets'),
  (4777, 'sujets'),
  (2435, 'univers'),
  (847, 'univers'),
  (4011, 'sujets'),
  (4689, 'styles'),
  (4789, 'styles'),
  (4368, 'styles'),
  (4810, 'styles'),
  (4832, 'univers'),
  (4286, 'sujets'),
  (4300, 'sujets'),
  (2890, 'sujets'),
  (4032, 'styles'),
  (4900, 'styles'),
  (4770, 'univers'),
  (4670, 'styles'),
  (4443, 'styles'),
  (4723, 'styles'),
  (4615, 'sujets'),
  (4394, 'sujets'),
  (4662, 'sujets'),
  (4299, 'sujets'),
  (4740, 'univers'),
  (4449, 'sujets'),
  (4131, 'styles'),
  (4220, 'univers'),
  (4797, 'styles'),
  (4830, 'univers'),
  (4387, 'univers'),
  (4370, 'styles'),
  (4711, 'sujets'),
  (4198, 'styles'),
  (4343, 'styles'),
  (4054, 'univers'),
  (4750, 'styles'),
  (4336, 'univers'),
  (4272, 'styles'),
  (4905, 'univers'),
  (3996, 'univers'),
  (4702, 'univers'),
  (4309, 'sujets'),
  (4190, 'styles'),
  (4096, 'sujets'),
  (4162, 'sujets'),
  (4137, 'sujets'),
  (4725, 'sujets'),
  (4434, 'sujets'),
  (3995, 'univers'),
  (4168, 'univers'),
  (4576, 'sujets'),
  (4827, 'styles'),
  (4479, 'univers'),
  (4464, 'sujets'),
  (4874, 'univers'),
  (4696, 'univers'),
  (4611, 'styles'),
  (4703, 'sujets'),
  (4579, 'sujets'),
  (4517, 'sujets'),
  (4865, 'sujets'),
  (4720, 'univers'),
  (1854, 'univers'),
  (4059, 'sujets'),
  (4849, 'styles'),
  (4610, 'sujets'),
  (4066, 'sujets'),
  (4741, 'styles'),
  (4296, 'sujets'),
  (4472, 'sujets'),
  (4245, 'styles'),
  (4301, 'styles'),
  (4079, 'univers'),
  (4113, 'sujets'),
  (4293, 'sujets'),
  (4415, 'sujets'),
  (4067, 'sujets'),
  (4511, 'sujets'),
  (4408, 'sujets'),
  (3994, 'univers'),
  (4804, 'univers'),
  (4018, 'sujets'),
  (4499, 'sujets'),
  (4642, 'sujets'),
  (4851, 'sujets'),
  (4056, 'styles'),
  (4271, 'styles'),
  (4892, 'univers'),
  (4084, 'sujets'),
  (4117, 'sujets'),
  (4529, 'sujets'),
  (4288, 'sujets'),
  (4803, 'univers'),
  (4142, 'sujets'),
  (4614, 'sujets'),
  (4506, 'sujets'),
  (4934, 'sujets'),
  (4819, 'sujets'),
  (4249, 'sujets'),
  (4801, 'sujets'),
  (4787, 'univers'),
  (4671, 'sujets'),
  (4549, 'styles'),
  (4875, 'sujets'),
  (4507, 'sujets'),
  (4561, 'sujets'),
  (4266, 'styles'),
  (4383, 'sujets'),
  (140858, 'univers'),
  (4726, 'sujets'),
  (4192, 'sujets'),
  (4682, 'univers'),
  (4728, 'sujets'),
  (4850, 'sujets'),
  (4401, 'sujets'),
  (4409, 'sujets'),
  (4887, 'sujets'),
  (140852, 'univers'),
  (4944, 'univers'),
  (4683, 'styles'),
  (4430, 'sujets'),
  (1914, 'sujets'),
  (4044, 'univers'),
  (4161, 'sujets'),
  (4508, 'sujets'),
  (4385, 'sujets'),
  (4691, 'sujets'),
  (3993, 'univers'),
  (4793, 'styles'),
  (4709, 'styles'),
  (4831, 'styles'),
  (4945, 'sujets'),
  (4674, 'sujets'),
  (4784, 'styles'),
  (4713, 'sujets'),
  (1877, 'sujets'),
  (4490, 'styles'),
  (4780, 'styles'),
  (4846, 'sujets'),
  (4228, 'sujets'),
  (4877, 'sujets'),
  (4258, 'sujets'),
  (4241, 'univers'),
  (4166, 'sujets'),
  (4551, 'univers'),
  (4152, 'styles'),
  (4842, 'sujets'),
  (4437, 'sujets'),
  (4491, 'sujets'),
  (4188, 'univers'),
  (4811, 'sujets'),
  (4133, 'sujets'),
  (4768, 'sujets'),
  (4785, 'sujets'),
  (4405, 'sujets'),
  (4033, 'sujets'),
  (4639, 'styles'),
  (4852, 'styles'),
  (4345, 'sujets'),
  (4158, 'sujets'),
  (4844, 'styles'),
  (4880, 'univers'),
  (4413, 'sujets'),
  (4120, 'univers'),
  (4223, 'sujets'),
  (4584, 'sujets'),
  (4676, 'univers'),
  (4135, 'univers'),
  (4679, 'sujets'),
  (4765, 'sujets'),
  (4144, 'univers'),
  (4522, 'sujets'),
  (4469, 'styles'),
  (4311, 'sujets'),
  (4275, 'sujets'),
  (4604, 'sujets')
) v(id, theme)
where k.id = v.id and k.theme is null;

insert into public.mots_wfg1_a_corriger (keyword_id, theme, correction) values
  (4926, 'sujets', 'violence conjugale'),
  (4269, 'sujets', 'dilemme moral'),
  (4468, 'sujets', 'intelligence artificielle'),
  (4461, 'sujets', 'identité culturelle'),
  (4742, 'sujets', 'relations intenses'),
  (4470, 'sujets', 'intergénérationnel'),
  (4390, 'sujets', 'funérailles'),
  (4911, 'sujets', 'végétarien'),
  (4417, 'sujets', 'grossesse'),
  (4594, 'univers', 'mythologie grecque'),
  (4896, 'sujets', 'troubles dissociatifs de l''identité'),
  (4450, 'styles', 'huis clos'),
  (4306, 'sujets', 'enfant martyr'),
  (4730, 'styles', 'réinterprétation'),
  (4106, 'sujets', 'brûlé vif'),
  (4764, 'sujets', 'Roméo et Juliette'),
  (4889, 'sujets', 'traumatisme'),
  (4377, 'univers', 'forêt amazonienne'),
  (4420, 'sujets', 'guérisseur'),
  (4869, 'sujets', 'TDAH'),
  (4091, 'univers', 'bibliothèque'),
  (4487, 'sujets', 'Jérôme Bosch'),
  (4488, 'univers', 'jeu d''échecs'),
  (4339, 'styles', 'expressionnisme allemand'),
  (4884, 'sujets', 'transsexualité'),
  (140840, 'univers', 'Antarctique'),
  (4332, 'sujets', 'évasion fiscale'),
  (4783, 'sujets', 'Schubert'),
  (4786, 'univers', 'SDECE'),
  (4340, 'sujets', 'Extinction Rebellion'),
  (4329, 'univers', 'état-major de l''armée'),
  (4486, 'sujets', 'Jean-Paul Sartre'),
  (4833, 'univers', 'squat'),
  (4514, 'sujets', 'langue des signes'),
  (4016, 'styles', 'afrofuturiste'),
  (2395, 'sujets', 'GPA'),
  (4089, 'sujets', 'best friends forever'),
  (4864, 'styles', 'symbolisme'),
  (4279, 'sujets', 'drogue Bonzaï'),
  (4774, 'sujets', 'samouraï'),
  (4242, 'univers', 'débarquement de navires'),
  (4946, 'sujets', 'wwoofing'),
  (4436, 'sujets', 'hétéronormativité')
on conflict (keyword_id) do nothing;

-- Fait passer les mots de WFG 1 d'une fiche (ou de toutes) dans la ligne
-- de l'auteur, sans dépasser dix par thème.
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
      and not public.mot_de_l_escalier(k.label_fr)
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

-- La page « Mots à corriger » : les mots en attente, avec leur nombre de fiches.
create or replace function public.mots_wfg1_a_corriger_liste()
returns table (keyword_id bigint, mot text, correction text, theme text, fiches bigint)
language sql
stable
security definer
set search_path = public
as $$
  select c.keyword_id, k.label_fr, c.correction, c.theme,
         (select count(*) from public.project_keywords pk where pk.keyword_id = c.keyword_id)
  from public.mots_wfg1_a_corriger c
  join public.keywords k on k.id = c.keyword_id
  where public.is_admin() and c.traite_le is null
  order by 5 desc, 2;
$$;
revoke all on function public.mots_wfg1_a_corriger_liste() from public, anon;
grant execute on function public.mots_wfg1_a_corriger_liste() to authenticated;

-- Corriger un mot : s'il existe déjà sous la bonne orthographe, les fiches
-- passent sur ce mot-là ; sinon le mot est réécrit. Puis il entre dans la
-- ligne des auteurs. Garder tel quel = p_label null.
create or replace function public.corriger_mot_wfg1(p_keyword bigint, p_label text default null)
returns void
language plpgsql
security definer
set search_path = public, extensions
as $fn$
declare
  v_theme text;
  v_label text := nullif(btrim(p_label), '');
  v_slug text;
  v_cible bigint;
begin
  if not public.is_admin() then raise exception 'Réservé à l''administration'; end if;
  select theme into v_theme from public.mots_wfg1_a_corriger where keyword_id = p_keyword and traite_le is null;
  if v_theme is null then return; end if;

  v_cible := p_keyword;
  if v_label is not null and v_label <> (select label_fr from public.keywords where id = p_keyword) then
    v_slug := btrim(regexp_replace(lower(public.sans_accent(v_label)), '[^a-z0-9]+', '_', 'g'), '_');
    select id into v_cible from public.keywords where slug = v_slug and id <> p_keyword;
    if v_cible is null then
      update public.keywords set label_fr = v_label, slug = v_slug where id = p_keyword;
      v_cible := p_keyword;
    else
      -- Le bon mot existe : on y rattache tout, puis l'ancien disparaît.
      insert into public.project_keywords (project_id, keyword_id, source, theme_auteur)
        select project_id, v_cible, source, theme_auteur from public.project_keywords where keyword_id = p_keyword
        on conflict (project_id, keyword_id) do nothing;
      insert into public.character_keywords (character_id, keyword_id, source)
        select character_id, v_cible, source from public.character_keywords where keyword_id = p_keyword
        on conflict do nothing;
      insert into public.profile_keywords (profile_id, keyword_id, source)
        select profile_id, v_cible, source from public.profile_keywords where keyword_id = p_keyword
        on conflict do nothing;
      update public.mots_wfg1_a_corriger set traite_le = now() where keyword_id = p_keyword;
      delete from public.keywords where id = p_keyword;
    end if;
  end if;

  update public.keywords set theme = coalesce(theme, v_theme) where id = v_cible;
  update public.mots_wfg1_a_corriger set traite_le = now() where keyword_id = p_keyword;
  perform public.passer_mots_wfg1_a_l_auteur(v_cible);
end;
$fn$;
revoke all on function public.corriger_mot_wfg1(bigint, text) from public, anon;
grant execute on function public.corriger_mot_wfg1(bigint, text) to authenticated;

select public.passer_mots_wfg1_a_l_auteur();

notify pgrst, 'reload schema';
