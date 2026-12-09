-- Onglet admin « Profils sans pays » (09/12/2026). Sarah : « je n'aime pas
-- du tout travailler avec les documents […] Je préfère avoir un onglet dans
-- admin comme cela je remplis de temps en temps ».
-- Les profils sans pays (où le talent habite), porteurs d'un projet d'abord :
-- sans pays, un profil n'est placé sur le globe que par son pays d'origine
-- ou la fin de son adresse email. Les indices (adresse, téléphone) sont
-- montrés, jamais posés d'office. Réservé à l'administration.
create or replace function public.profils_sans_pays()
returns table (
  profile_id uuid, prenom text, nom text, email text, telephone text,
  projets text, en_equipe boolean, pays_origine text, ville text
)
language sql stable security definer
set search_path to 'public'
as $$
  select o.id, o.first_name, o.last_name,
         case when u.email like '%@sans-adresse.invalid' then null else u.email::text end,
         nullif(btrim(d.phone), ''),
         (select string_agg(p.title, ' ; ' order by p.title) from public.projects p where p.owner_id = o.id),
         exists (select 1 from public.project_co_authors c where c.profile_id = o.id),
         nullif(btrim(o.pays_origine), ''),
         nullif(btrim(o.city), '')
  from public.profiles o
  left join auth.users u on u.id = o.id
  left join public.profile_private_details d on d.profile_id = o.id
  where public.is_admin()
    and coalesce(btrim(o.country), '') = ''
    and o.anonymized_at is null and o.departed_at is null
  order by o.last_name nulls last, o.first_name
$$;
revoke all on function public.profils_sans_pays() from public, anon;
grant execute on function public.profils_sans_pays() to authenticated;
