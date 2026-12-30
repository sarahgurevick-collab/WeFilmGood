-- Producteurs de WFG 1 classés CinéFan (30/12/2026, Sarah : « Alby James. Il
-- n'est pas du tout cinefan mais producteur », puis « Oui, sors-moi la liste
-- des 100 avec société » — une liste = un onglet d'admin, pas un fichier).
-- La règle du 08/10 (0147) a placé en CinéFan les producteurs de WFG 1 jamais
-- validés et sans projet. L'onglet les montre pour qu'elle tranche un par un.
create or replace function public.producteurs_non_valides()
 returns table(profile_id uuid, nom text, email text, societe text, fonction text, ville text, pays text, inscrit_le date, bio text, autre_profil boolean)
 language sql
 stable security definer
 set search_path to ''
as $fn$
  select p.id,
         p.full_name,
         case when u.email like '%@sans-adresse.invalid' then null else u.email end,
         nullif(trim(coalesce(p.societe, a.society_name)), ''),
         nullif(trim(a.job), ''),
         p.city,
         p.country,
         a.registration_date::date,
         nullif(trim(coalesce(p.bio, p.biofilmo, a.biofilmo_fr, a.introduction_fr)), ''),
         exists (select 1 from public.profiles q
                  where q.id <> p.id and lower(trim(q.full_name)) = lower(trim(p.full_name))
                    and nullif(trim(p.full_name), '') is not null)
    from public.profiles p
    join wfg1.accounts a on a.user_id = p.legacy_user_id
    left join auth.users u on u.id = p.id
   where public.is_admin()
     and a.role = 'producer'
     and p.category::text = 'cinephile'
   order by lower(coalesce(nullif(trim(p.societe), ''), 'zzz')), lower(p.full_name);
$fn$;

revoke all on function public.producteurs_non_valides() from public, anon;
grant execute on function public.producteurs_non_valides() to authenticated;
