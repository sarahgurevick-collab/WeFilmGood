-- L'onglet « Producteurs non validés » s'ouvre aux autres métiers (30/12/2026,
-- Sarah : « Regarde aussi les réalisateurs, comédiens et compositeurs »). La
-- règle du 08/10 (0147) a aussi classé CinéFan 269 réalisateurs, 86 comédiens,
-- 29 compositeurs et 16 autres talents de WFG 1 jamais validés et sans projet.
-- La liste dit le métier de WFG 1 et si le profil a une photo ; ceux qui ont
-- une société, une bio ou une photo passent devant.
drop function if exists public.producteurs_non_valides();
create function public.producteurs_non_valides()
 returns table(profile_id uuid, metier text, nom text, email text, societe text, ville text, pays text, inscrit_le date, bio text, photo boolean, autre_profil boolean)
 language sql
 stable security definer
 set search_path to ''
as $fn$
  select p.id,
         a.role,
         p.full_name,
         case when u.email like '%@sans-adresse.invalid' then null else u.email end,
         nullif(trim(coalesce(p.societe, a.society_name)), ''),
         p.city,
         p.country,
         a.registration_date::date,
         nullif(trim(coalesce(p.bio, p.biofilmo, a.biofilmo_fr, a.introduction_fr)), ''),
         p.avatar_url is not null,
         exists (select 1 from public.profiles q
                  where q.id <> p.id and lower(trim(q.full_name)) = lower(trim(p.full_name))
                    and nullif(trim(p.full_name), '') is not null)
    from public.profiles p
    join wfg1.accounts a on a.user_id = p.legacy_user_id
    left join auth.users u on u.id = p.id
   where public.is_admin()
     and a.role in ('producer','director','actor','composer','editor','photodirector',
                    'animator2d3d','soundengineer','hdecorator','sfxcreator')
     and p.category::text = 'cinephile'
   order by (nullif(trim(coalesce(p.bio, p.biofilmo, a.biofilmo_fr, a.introduction_fr)), '') is null),
            (p.avatar_url is null),
            lower(coalesce(nullif(trim(p.societe), ''), 'zzz')), lower(p.full_name);
$fn$;

revoke all on function public.producteurs_non_valides() from public, anon;
grant execute on function public.producteurs_non_valides() to authenticated;

-- Le bouton de la ligne : le métier de WFG 1 dit où ranger le profil (un
-- producteur en producteur, les autres en talent) ; validé du même geste,
-- Sarah se porte garante. Ne touche qu'un profil encore CinéFan.
create or replace function public.passer_professionnel(p_id uuid)
 returns boolean
 language plpgsql
 security definer
 set search_path to ''
as $fn$
declare
  v_metier text;
  v_role text;
begin
  if not public.is_admin() then return false; end if;
  select a.role into v_metier
    from public.profiles p join wfg1.accounts a on a.user_id = p.legacy_user_id
   where p.id = p_id and p.category::text = 'cinephile';
  v_role := case v_metier
    when 'producer' then 'producteur' when 'director' then 'realisateur'
    when 'actor' then 'comedien' when 'composer' then 'compositeur'
    when 'editor' then 'monteur' when 'photodirector' then 'directeur_photo'
    when 'animator2d3d' then 'animateur_2d_3d' when 'soundengineer' then 'sound_designer'
    else null end;
  if v_role is null then return false; end if;
  update public.profiles
     set category = (case when v_metier = 'producer' then 'producteur' else 'talent' end)::public.profile_category,
         validation_status = 'validee'
   where id = p_id;
  insert into public.profile_roles (profile_id, role_slug) values (p_id, v_role)
  on conflict do nothing;
  return true;
end;
$fn$;

revoke all on function public.passer_professionnel(uuid) from public, anon;
grant execute on function public.passer_professionnel(uuid) to authenticated;
