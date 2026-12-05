-- =====================================================================
-- Les mots-clés demandés par l'auteur (05/12/2026, Sarah : « ok pour le
-- bouton », « laisser ce mot affiché, comme demandé par l'auteur. Et c'est
-- moi qui valide en admin », « la vérification en admin c'est plus pour les
-- fautes d'orthographe et vérifier que la demande […] est légitime »).
--
-- Un mot que le site ne connaît pas : « Demander ce mot » le pose tout de
-- suite dans la barre de l'auteur, d'une autre couleur. Il attend ici, hors
-- des mots-clés (ni Finder, ni recherche, ni match), jusqu'à ce que l'admin
-- l'accepte (corrigé s'il le faut) ou le refuse, sur /admin/mots-demandes.
-- Accepté, il devient un vrai mot-clé, proposé ensuite à tous les auteurs.
-- =====================================================================

create table if not exists public.mots_cles_demandes (
  id bigint generated always as identity primary key,
  project_id uuid not null references public.projects(id) on delete cascade,
  label text not null,
  theme text check (theme in ('styles', 'sujets', 'univers')),
  cle text generated always as (btrim(regexp_replace(lower(public.sans_accent(label)), '[^a-z0-9]+', '_', 'g'), '_')) stored,
  demande_par uuid,
  demande_le timestamptz not null default now(),
  unique (project_id, cle)
);
alter table public.mots_cles_demandes enable row level security;

drop policy if exists "mots demandés : auteur et admin" on public.mots_cles_demandes;
create policy "mots demandés : auteur et admin" on public.mots_cles_demandes
  for select using (
    public.is_admin() or exists (select 1 from public.projects p where p.id = project_id and p.owner_id = auth.uid())
  );
grant select on public.mots_cles_demandes to authenticated;

-- Un mot accepté par l'admin est proposé à tous les auteurs, comme ceux des nuages.
alter table public.keywords add column if not exists valide_admin boolean not null default false;

create or replace function public.mot_cle_proposable(p_keyword bigint)
returns boolean
language sql
stable security definer
set search_path to 'public'
as $function$
  select not public.mot_de_l_escalier((select label_fr from public.keywords where id = p_keyword))
     and (exists (select 1 from public.keywords k where k.id = p_keyword and k.valide_admin)
          or exists (select 1 from public.keywords k join public.nuages_mots_cles n on n.slug = k.slug where k.id = p_keyword)
          or exists (select 1 from public.project_keywords pk
                      where pk.keyword_id = p_keyword and pk.source in ('ia', 'forme', 'sous_genre')));
$function$;

-- Même enregistrement qu'en 0369, plus les mots demandés : un mot envoyé par
-- l'outil qui n'est AUCUN mot-clé connu est rangé dans mots_cles_demandes
-- (l'outil n'envoie un mot inconnu que si l'auteur a cliqué « Demander ce
-- mot »). Un mot connu mais écarté (escalier) reste ignoré, comme avant.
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

  -- Les mots demandés : ceux qui ne sont aucun mot-clé.
  with demandes as (
    select distinct on (cle) label, theme, cle from (
      select left(regexp_replace(btrim(o.m), '\s+', ' ', 'g'), 60) as label,
             case when p_themes[o.n] in ('styles', 'sujets', 'univers') then p_themes[o.n] end as theme,
             btrim(regexp_replace(lower(public.sans_accent(btrim(o.m))), '[^a-z0-9]+', '_', 'g'), '_') as cle,
             o.n
      from unnest(coalesce(p_mots, '{}')) with ordinality o(m, n)
    ) d
    where cle <> ''
      and not exists (select 1 from public.keywords k where k.slug = d.cle)
    order by cle, n
  ),
  retires as (
    delete from public.mots_cles_demandes md
     where md.project_id = p_project and md.cle not in (select cle from demandes)
  )
  insert into public.mots_cles_demandes (project_id, label, theme, demande_par)
  select p_project, label, theme, auth.uid() from demandes
  on conflict (project_id, cle) do update set theme = excluded.theme;

  return array(select k.label_fr from unnest(v_ids) with ordinality u(id, n) join public.keywords k on k.id = u.id order by u.n);
end;
$fn$;
revoke all on function public.poser_mots_cles_auteur(uuid, text[], text[]) from public, anon;
grant execute on function public.poser_mots_cles_auteur(uuid, text[], text[]) to authenticated, service_role;

-- La liste de l'admin : un mot par ligne, avec la fiche et l'auteur.
create or replace function public.mots_cles_demandes_liste()
returns table (id bigint, label text, theme text, project_id uuid, titre text, auteur text, demande_le timestamptz)
language sql
stable security definer
set search_path = public
as $fn$
  select md.id, md.label, md.theme, md.project_id, p.title,
         nullif(btrim(coalesce(pr.first_name, '') || ' ' || coalesce(pr.last_name, '')), ''), md.demande_le
  from public.mots_cles_demandes md
  join public.projects p on p.id = md.project_id
  left join public.profiles pr on pr.id = p.owner_id
  where public.is_admin()
  order by md.demande_le;
$fn$;
revoke all on function public.mots_cles_demandes_liste() from public, anon;
grant execute on function public.mots_cles_demandes_liste() to authenticated;

-- Accepter : le mot (corrigé ou non) devient un mot-clé, posé sur chaque fiche
-- qui l'a demandé sous la même écriture ; il est ensuite proposé à tous.
create or replace function public.accepter_mot_demande(p_id bigint, p_label text default null, p_theme text default null)
returns void
language plpgsql
security definer
set search_path = public, extensions
as $fn$
declare
  v_demande public.mots_cles_demandes;
  v_label text;
  v_slug text;
  v_theme text;
  v_kw bigint;
begin
  if not public.is_admin() then
    raise exception 'Réservé à l''administration';
  end if;
  select * into v_demande from public.mots_cles_demandes where id = p_id;
  if not found then return; end if;

  v_label := left(regexp_replace(btrim(coalesce(nullif(btrim(p_label), ''), v_demande.label)), '\s+', ' ', 'g'), 60);
  v_slug := btrim(regexp_replace(lower(public.sans_accent(v_label)), '[^a-z0-9]+', '_', 'g'), '_');
  v_theme := case when p_theme in ('styles', 'sujets', 'univers') then p_theme else v_demande.theme end;
  if v_slug = '' then
    raise exception 'Mot vide';
  end if;

  select id into v_kw from public.keywords where slug = v_slug;
  if v_kw is null then
    insert into public.keywords (slug, label_fr, theme, valide_admin)
    values (v_slug, v_label, v_theme, true)
    returning id into v_kw;
  else
    update public.keywords set valide_admin = true, theme = coalesce(theme, v_theme) where id = v_kw;
  end if;

  insert into public.project_keywords (project_id, keyword_id, source, theme_auteur)
  select md.project_id, v_kw, 'demande_auteur', coalesce(v_theme, md.theme)
  from public.mots_cles_demandes md
  where md.cle = v_demande.cle
  on conflict (project_id, keyword_id) do update set source = 'demande_auteur', theme_auteur = excluded.theme_auteur;

  delete from public.mots_cles_demandes where cle = v_demande.cle;
end;
$fn$;
revoke all on function public.accepter_mot_demande(bigint, text, text) from public, anon;
grant execute on function public.accepter_mot_demande(bigint, text, text) to authenticated;

-- Refuser : le mot disparaît de la barre de l'auteur.
create or replace function public.refuser_mot_demande(p_id bigint)
returns void
language plpgsql
security definer
set search_path = public
as $fn$
begin
  if not public.is_admin() then
    raise exception 'Réservé à l''administration';
  end if;
  delete from public.mots_cles_demandes where id = p_id;
end;
$fn$;
revoke all on function public.refuser_mot_demande(bigint) from public, anon;
grant execute on function public.refuser_mot_demande(bigint) to authenticated;

notify pgrst, 'reload schema';
