-- Avoir du dépôt : l'échange se fait un soleil à la fois (Sarah, 10/12/2026 :
-- « Le bouton : Prendre 1 soleil, je pense que ce sera moins dissuasif. Il
-- restera donc 1 soleil à utiliser ou à déduire de la fiche de lecture »).
-- Un soleil = 3,50 €. La colonne soleils compte ceux déjà pris ; ce qui reste
-- de l'avoir (amount_cents - soleils × 350) se déduit du prochain dépôt.
-- L'avoir n'est « utilisé » en soleils que lorsqu'il n'en reste rien.
create or replace function public.echanger_avoir_contre_soleils() returns boolean
 language plpgsql security definer set search_path to 'public' as $$
declare
  v_moi uuid := auth.uid();
  v_id uuid;
begin
  if v_moi is null or not public.a_une_adhesion_active(v_moi) then return false; end if;
  perform pg_advisory_xact_lock(hashtext('avoir:' || v_moi::text));
  select a.id into v_id
    from public.avoirs_depot a
   where a.profile_id = v_moi and a.utilise_le is null
     and (a.expire_le is null or a.expire_le > now())
     and a.amount_cents - coalesce(a.soleils, 0) * 350 >= 350
     and not exists (select 1 from public.lecture_demandes d
                      where d.avoir_id = a.id and d.status = 'en_attente_paiement'
                        and d.created_at > now() - interval '1 hour')
   order by a.cree_le
   limit 1;
  if v_id is null then return false; end if;
  update public.avoirs_depot
     set soleils = coalesce(soleils, 0) + 1,
         utilise_le = case when amount_cents - (coalesce(soleils, 0) + 1) * 350 < 350 then now() end,
         utilise_pour = case when amount_cents - (coalesce(soleils, 0) + 1) * 350 < 350 then 'soleils' end
   where id = v_id;
  return true;
end;
$$;
revoke all on function public.echanger_avoir_contre_soleils() from anon, public;
grant execute on function public.echanger_avoir_contre_soleils() to authenticated;

-- Les soleils du pack qui restent : tous ceux pris avec un avoir comptent,
-- que le reste de l'avoir ait ensuite servi à un dépôt ou non.
create or replace function public.soleils_pack_restants(p_profile uuid default auth.uid()) returns int
 language sql stable security definer set search_path to 'public' as $$
  select greatest(0,
    coalesce((select sum(nombre) from public.soleils_achats
              where profile_id = p_profile and status = 'payee'), 0)
    + coalesce((select sum(soleils) from public.avoirs_depot
                where profile_id = p_profile), 0)
    - (select count(*) from public.gravity_ouvertures where profile_id = p_profile and source = 'pack')
    - (select count(*) from public.soleil_profils where profile_id = p_profile and source = 'pack'))::int
  where p_profile = auth.uid() or public.is_admin();
$$;
