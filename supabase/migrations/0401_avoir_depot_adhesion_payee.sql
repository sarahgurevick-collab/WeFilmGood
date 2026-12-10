-- Avoir du dépôt : réservé aux adhésions réellement payées (Sarah, 10/12/2026 :
-- « Les adhésions données par moi ne profitent pas de cette offre. UNIQUEMENT
-- les talents qui ont une vraie adhésion à 7 euros / mois effective »).
-- Payée = passée par HelloAsso avec un montant ; une adhésion posée par
-- l'administration (payment_provider 'admin', 0 €) ne donne pas d'avoir.
-- Rien n'est écrit sur le site à ce sujet (ni chez Mira).
create or replace function public.a_une_adhesion_payee(p_profile_id uuid) returns boolean
 language sql stable set search_path to 'public' as $$
  select exists (
    select 1 from public.memberships
    where profile_id = p_profile_id
      and status = 'active'
      and (expires_at is null or expires_at > now())
      and payment_provider = 'helloasso' and coalesce(amount_cents, 0) > 0
  );
$$;

create or replace function public.avoir_depot_au_paiement() returns trigger
 language plpgsql security definer set search_path to 'public' as $$
begin
  if new.status = 'payee' and (tg_op = 'INSERT' or old.status is distinct from 'payee') then
    if new.avoir_id is not null then
      update public.avoirs_depot
         set utilise_le = now(), utilise_pour = 'depot', depot_id = new.id
       where id = new.avoir_id and utilise_le is null;
    end if;
    -- Seul un dépôt réellement payé, sans avoir déduit, donne un avoir (ni
    -- reprise de WFG 1, ni lecture en réserve), et seulement à un adhérent
    -- dont l'adhésion est payée.
    if new.avoir_id is null
       and new.payment_provider = 'helloasso' and new.amount_cents > 0
       and public.a_une_adhesion_payee(new.profile_id) then
      insert into public.avoirs_depot (profile_id, lecture_demande_id, expire_le)
      values (
        new.profile_id,
        new.id,
        (select max(m.expires_at) from public.memberships m
          where m.profile_id = new.profile_id and m.status = 'active'
            and (m.expires_at is null or m.expires_at > now())
            and m.payment_provider = 'helloasso' and coalesce(m.amount_cents, 0) > 0)
      )
      on conflict (lecture_demande_id) do nothing;
    end if;
  end if;
  return new;
end;
$$;

create or replace function public.echanger_avoir_contre_soleils() returns boolean
 language plpgsql security definer set search_path to 'public' as $$
declare
  v_moi uuid := auth.uid();
  v_id uuid;
begin
  if v_moi is null or not public.a_une_adhesion_payee(v_moi) then return false; end if;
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

-- L'avoir donné le 09/12 à un dépôt dont l'adhésion était offerte : retiré
-- (jamais montré au membre, jamais utilisé).
delete from public.avoirs_depot a
 where a.utilise_le is null and a.soleils is null
   and not public.a_une_adhesion_payee(a.profile_id);
