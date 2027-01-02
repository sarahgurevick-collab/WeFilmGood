-- Les producteurs exécutifs de l'annuaire Film France, à inviter (02/01/2027, Sarah :
-- « J'aimerai inviter ces producteurs pour notre sélection de projets pour Clermont »).
-- Elle a enregistré elle-même les trois pages de l'annuaire : 31 sociétés. Elles
-- rejoignent producteurs_a_convertir (0214, aucun profil créé), source 'film_france'.
-- Comme en 0214, les lignes elles-mêmes (des adresses de personnes) ne sont pas dans
-- le dépôt : ~/imports/film-france/producteurs_executifs_2027-01-02.sql.
-- Onglet /admin/producteurs-film-france : la liste, et un bouton pour noter qui est invité.
begin;

alter table public.producteurs_a_convertir add column if not exists invite_le timestamptz;

create or replace function public.producteurs_film_france_liste()
returns table (
  id uuid, societe text, prenom text, nom text, ville_pays text, email text,
  autres_adresses text[], telephone text, site text, objet text,
  invite_le timestamptz, profile_id uuid
)
language sql
stable security definer
set search_path = public
as $fn$
  select p.id, p.societe, p.prenom, p.nom, p.ville_pays, p.email,
         p.autres_adresses, p.telephone, p.site, p.objet, p.invite_le,
         -- Déjà inscrit sur le site, sous l'une de ses adresses ?
         coalesce(p.profile_id, (
           select u.id from auth.users u
           where lower(u.email) = lower(p.email) or lower(u.email) = any(p.autres_adresses)
           limit 1))
  from public.producteurs_a_convertir p
  where public.is_admin() and p.source = 'film_france'
  order by p.societe;
$fn$;
revoke all on function public.producteurs_film_france_liste() from public, anon;
grant execute on function public.producteurs_film_france_liste() to authenticated;

create or replace function public.noter_producteur_invite(p_id uuid, p_invite boolean)
returns void
language plpgsql
security definer
set search_path = public
as $fn$
begin
  if not public.is_admin() then
    raise exception 'Réservé à l''administration';
  end if;
  update public.producteurs_a_convertir
  set invite_le = case when p_invite then now() end
  where id = p_id;
end;
$fn$;
revoke all on function public.noter_producteur_invite(uuid, boolean) from public, anon;
grant execute on function public.noter_producteur_invite(uuid, boolean) to authenticated;

commit;
notify pgrst, 'reload schema';
