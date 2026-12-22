-- Le métier certifié d'un membre (22/12/2026, Sarah : « Il faut donc marquer
-- une différence entre les métiers "certifiés" et les autres », pour qu'un
-- faux producteur ne contacte pas les auteurs en tant que tel). Certifié =
-- le profil est validé par l'équipe, et le métier est celui de « Je suis… » :
-- Producteur, ou le premier métier du talent. Un talent validé avant le
-- premier métier (metier_principal vide) garde tous ses métiers hors écriture
-- certifiés, puisque l'équipe l'a validé ainsi. Les métiers d'écriture ne se
-- vérifient pas : jamais de coche.
create or replace function public.metiers_certifies(p_ids uuid[])
returns table (profile_id uuid, slugs text[], libelles text[])
language sql stable security definer set search_path = public as $$
  with c as (
    select p.id, 'producteur'::text as slug
      from profiles p
     where p.id = any(p_ids) and p.validation_status = 'validee' and p.category = 'producteur'
    union
    select p.id, p.metier_principal
      from profiles p
     where p.id = any(p_ids) and p.validation_status = 'validee' and p.category = 'talent'
       and p.metier_principal is not null
    union
    select p.id, pr.role_slug
      from profiles p
      join profile_roles pr on pr.profile_id = p.id
     where p.id = any(p_ids) and p.validation_status = 'validee' and p.category = 'talent'
       and p.metier_principal is null
       and pr.role_slug not in ('lecteur', 'producteur', 'scenariste', 'romancier', 'auteur_bd', 'auteur_theatre')
  )
  select c.id, array_agg(c.slug order by r.position), array_agg(r.label_fr order by r.position)
    from c join roles r on r.slug = c.slug
   group by c.id;
$$;
revoke all on function public.metiers_certifies(uuid[]) from public, anon;
grant execute on function public.metiers_certifies(uuid[]) to authenticated, service_role;
