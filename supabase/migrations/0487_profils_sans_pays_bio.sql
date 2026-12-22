-- Onglet admin « Profils sans pays » : une colonne « Bio » (22/12/2026, Sarah :
-- « peux tu mettre une colonne Bio que je remplis si elle manque ? »).
-- La biographie du profil est renvoyée par la liste. Elle n'est écrite que
-- si elle est vide (voir actions.ts) : une bio déjà écrite n'est jamais écrasée.
drop function if exists public.profils_sans_pays();

create function public.profils_sans_pays()
returns table (
  profile_id uuid, prenom text, nom text, email text, telephone text,
  projets text, en_equipe boolean, pays_origine text, ville text, bio text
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
         nullif(btrim(o.city), ''),
         nullif(btrim(o.bio), '')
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
