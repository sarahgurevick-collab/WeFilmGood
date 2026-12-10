-- Avoir du dépôt : un dépôt payé AVEC l'avoir n'en redonne pas (Sarah, 10/12/2026 :
-- « Le 2eme depot est à 43, le 3eme depot est de nouveau à 50 et aura 7 euros de
-- crédit, le 4eme dépôt est à 43 »). Seul un dépôt payé plein tarif donne l'avoir.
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
    -- reprise de WFG 1, ni lecture en réserve), et seulement à un adhérent.
    if new.avoir_id is null
       and new.payment_provider = 'helloasso' and new.amount_cents > 0
       and public.a_une_adhesion_active(new.profile_id) then
      insert into public.avoirs_depot (profile_id, lecture_demande_id, expire_le)
      values (
        new.profile_id,
        new.id,
        (select max(m.expires_at) from public.memberships m
          where m.profile_id = new.profile_id and m.status = 'active'
            and (m.expires_at is null or m.expires_at > now()))
      )
      on conflict (lecture_demande_id) do nothing;
    end if;
  end if;
  return new;
end;
$$;
