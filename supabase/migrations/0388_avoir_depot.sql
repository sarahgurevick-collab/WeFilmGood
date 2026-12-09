-- L'avoir du dépôt (Sarah, 08-09/12/2026 : « Oui, construis l'avoir de 7 € »).
-- Chaque dépôt payé par un adhérent lui donne 7 € d'avoir (un mois
-- d'adhésion). Il s'utilise d'une des deux façons :
--   · 7 € de moins sur son prochain dépôt (43 € au lieu de 50 €) ;
--   · 2 soleils, ajoutés à ceux de son pack (3,50 € le soleil adhérent).
-- Réservé aux adhérents, valable jusqu'à la fin de l'adhésion en cours.
-- Un dépôt payé avec un avoir redonne un avoir ; un achat de Pack Soleils
-- n'en donne pas ; l'avoir ne se déduit pas de l'adhésion.

create table if not exists public.avoirs_depot (
  id                 uuid primary key default gen_random_uuid(),
  profile_id         uuid not null references public.profiles(id) on delete cascade,
  -- Le dépôt payé qui a donné cet avoir : un seul avoir par dépôt.
  lecture_demande_id uuid not null unique references public.lecture_demandes(id) on delete cascade,
  amount_cents       int  not null default 700 check (amount_cents > 0),
  cree_le            timestamptz not null default now(),
  -- La fin de l'adhésion en cours au moment du dépôt.
  expire_le          timestamptz,
  utilise_le         timestamptz,
  utilise_pour       text check (utilise_pour in ('depot', 'soleils')),
  -- Pris en soleils : combien (2 aujourd'hui).
  soleils            int check (soleils > 0),
  -- Déduit d'un dépôt : lequel.
  depot_id           uuid references public.lecture_demandes(id) on delete set null,
  check ((utilise_le is null) = (utilise_pour is null))
);
create index if not exists avoirs_depot_profil on public.avoirs_depot (profile_id);
alter table public.avoirs_depot enable row level security;
drop policy if exists "chacun voit ses avoirs, l'administration tous" on public.avoirs_depot;
create policy "chacun voit ses avoirs, l'administration tous" on public.avoirs_depot
  for select using (profile_id = auth.uid() or is_admin());
-- Écritures : seulement par le serveur (clé de service) et les fonctions ci-dessous.
revoke insert, update, delete on public.avoirs_depot from anon, authenticated;

-- L'avoir que ce dépôt, encore à payer, déduit de son prix.
alter table public.lecture_demandes
  add column if not exists avoir_id uuid references public.avoirs_depot(id) on delete set null;

-- Au paiement d'un dépôt : l'avoir qu'il déduisait est consommé, et
-- l'adhérent en reçoit un nouveau. Dans la base, pour que la page de
-- retour, la notification HelloAsso et le rattrapage horaire donnent tous
-- le même résultat, une seule fois.
create or replace function public.avoir_depot_au_paiement() returns trigger
 language plpgsql security definer set search_path to 'public' as $$
begin
  if new.status = 'payee' and (tg_op = 'INSERT' or old.status is distinct from 'payee') then
    if new.avoir_id is not null then
      update public.avoirs_depot
         set utilise_le = now(), utilise_pour = 'depot', depot_id = new.id
       where id = new.avoir_id and utilise_le is null;
    end if;
    -- Seul un dépôt réellement payé donne un avoir (ni reprise de WFG 1,
    -- ni lecture en réserve), et seulement à un adhérent.
    if new.payment_provider = 'helloasso' and new.amount_cents > 0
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
drop trigger if exists avoir_depot_au_paiement on public.lecture_demandes;
create trigger avoir_depot_au_paiement
  after insert or update of status on public.lecture_demandes
  for each row execute function public.avoir_depot_au_paiement();

-- Prendre son avoir en soleils : le plus ancien avoir encore valable.
-- Refusé pendant qu'un paiement de dépôt qui le déduit est en cours
-- (une heure), pour qu'il ne serve pas deux fois.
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
     and not exists (select 1 from public.lecture_demandes d
                      where d.avoir_id = a.id and d.status = 'en_attente_paiement'
                        and d.created_at > now() - interval '1 hour')
   order by a.cree_le
   limit 1;
  if v_id is null then return false; end if;
  update public.avoirs_depot
     set utilise_le = now(), utilise_pour = 'soleils', soleils = 2
   where id = v_id;
  return true;
end;
$$;
revoke all on function public.echanger_avoir_contre_soleils() from anon, public;
grant execute on function public.echanger_avoir_contre_soleils() to authenticated;

-- Les soleils du pack qui restent : achetés et payés, plus ceux pris avec
-- un avoir, moins ceux dépensés (projets et profils ouverts).
create or replace function public.soleils_pack_restants(p_profile uuid default auth.uid()) returns int
 language sql stable security definer set search_path to 'public' as $$
  select greatest(0,
    coalesce((select sum(nombre) from public.soleils_achats
              where profile_id = p_profile and status = 'payee'), 0)
    + coalesce((select sum(soleils) from public.avoirs_depot
                where profile_id = p_profile and utilise_pour = 'soleils'), 0)
    - (select count(*) from public.gravity_ouvertures where profile_id = p_profile and source = 'pack')
    - (select count(*) from public.soleil_profils where profile_id = p_profile and source = 'pack'))::int
  where p_profile = auth.uid() or public.is_admin();
$$;

notify pgrst, 'reload schema';
