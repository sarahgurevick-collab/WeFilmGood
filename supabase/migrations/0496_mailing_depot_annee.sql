-- Un mailing aux auteurs qui ont déposé un projet une année donnée
-- (24/12/2026, Sarah : « un email aux 500 auteurs qui ont déposé un projet en
-- 2026 », puis « Les 529 » = dépôts de l'ancien site ET du nouveau).
--
-- « Déposé » une année :
--   - sur WFG 1 : la vraie date de dépôt (projets_depot_wfg1.depose_le), pas
--     created_at, qui est la date de la reprise ;
--   - sur WFG 2 : un projet né ici et sorti du brouillon, ou une lecture payée.
-- Ce choix s'ajoute aux trois lignes existantes (catégorie, métier, langue)
-- et garde toutes leurs exclusions (désinscrits, lecteurs, adresses fictives).

alter table public.mailings add column if not exists depot_annee integer;

comment on column public.mailings.depot_annee is
  'Si renseigné : seulement les auteurs qui ont déposé un projet cette année-là.';

create or replace function public.mailing_destinataires_cible(
  p_categories text[],
  p_metiers text[],
  p_langues text[],
  p_depot_annee integer
) returns table (profile_id uuid, email text, prenom text)
language sql stable security definer set search_path = public as $$
  select d.profile_id, d.email, d.prenom
  from public.mailing_destinataires(p_categories, p_metiers, p_langues) d
  where p_depot_annee is null
     or exists (
          select 1
          from public.projects p
          join public.projets_depot_wfg1 w on w.project_id = p.id
          where p.owner_id = d.profile_id
            and w.depose_le >= make_date(p_depot_annee, 1, 1)
            and w.depose_le < make_date(p_depot_annee + 1, 1, 1))
     or exists (
          select 1
          from public.projects p
          where p.owner_id = d.profile_id
            and p.legacy_id is null
            and p.status <> 'brouillon'
            and p.created_at >= make_date(p_depot_annee, 1, 1)
            and p.created_at < make_date(p_depot_annee + 1, 1, 1))
     or exists (
          select 1
          from public.lecture_demandes l
          where l.profile_id = d.profile_id
            and l.status = 'payee'
            and l.created_at >= make_date(p_depot_annee, 1, 1)
            and l.created_at < make_date(p_depot_annee + 1, 1, 1));
$$;

revoke all on function public.mailing_destinataires_cible(text[], text[], text[], integer) from public, anon, authenticated;
grant execute on function public.mailing_destinataires_cible(text[], text[], text[], integer) to service_role;

-- La liste figée au moment de l'envoi suit le même choix.
create or replace function public.mailing_figer(p_mailing uuid) returns integer
language plpgsql security definer set search_path = public as $$
declare
  m public.mailings;
  n integer;
begin
  select * into m from public.mailings where id = p_mailing for update;
  if m.id is null or m.statut <> 'brouillon' then
    return null;
  end if;
  insert into public.mailing_envois (mailing_id, profile_id, email, prenom)
  select p_mailing, d.profile_id, d.email, d.prenom
  from public.mailing_destinataires_cible(m.categories, m.metiers, m.langues, m.depot_annee) d
  on conflict do nothing;
  get diagnostics n = row_count;
  update public.mailings
     set statut = 'envoi', nb_destinataires = n, lance_le = now(), battement = now()
   where id = p_mailing;
  return n;
end;
$$;

revoke all on function public.mailing_figer(uuid) from public, anon, authenticated;
grant execute on function public.mailing_figer(uuid) to service_role;

notify pgrst, 'reload schema';
