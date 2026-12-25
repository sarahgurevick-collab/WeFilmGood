-- Qui recommande qui (25/12/2026, Sarah).
--
-- « J'aimerais que des auteurs communiquent autour d'eux. Comment voir qui
-- recommande qui » ; « les personnes fiables sont recommandées par toi ou
-- Nicolas ou un talent de WFG ».
--
-- Chaque membre a un lien personnel (/i/CODE). Qui s'inscrit par ce lien
-- garde le nom de celui qui l'a invité (« Invité par Prénom »). Les avis du
-- CinéCrush d'une personne recommandée par une personne sûre paraissent sans
-- passer par le filtre ; ceux des inscrits directs restent filtrés.
--
-- Deux tables à part, et non deux colonnes du profil : un membre peut écrire
-- dans son propre profil, il ne doit pas pouvoir se donner un parrain.

create table if not exists public.liens_invitation (
  profile_id uuid primary key references public.profiles(id) on delete cascade,
  code       text not null unique check (code ~ '^[a-z0-9]{6,16}$'),
  cree_le    timestamptz not null default now()
);

create table if not exists public.recommandations (
  invite_id   uuid primary key references public.profiles(id) on delete cascade,
  -- Le compte de l'invitant supprimé : la ligne reste, sans nom.
  invitant_id uuid references public.profiles(id) on delete set null,
  cree_le     timestamptz not null default now(),
  check (invitant_id is distinct from invite_id)
);
create index if not exists recommandations_invitant on public.recommandations (invitant_id);

alter table public.liens_invitation enable row level security;
alter table public.recommandations enable row level security;

-- Lecture : son propre lien ; sa propre recommandation et celles qu'on a
-- faites ; l'administration lit tout. Aucune écriture pour un membre : le
-- serveur (clé de service) et le déclencheur d'inscription s'en chargent.
drop policy if exists "chacun lit son lien" on public.liens_invitation;
create policy "chacun lit son lien" on public.liens_invitation
  for select to authenticated
  using (profile_id = auth.uid() or public.is_admin());

drop policy if exists "chacun lit ses recommandations" on public.recommandations;
create policy "chacun lit ses recommandations" on public.recommandations
  for select to authenticated
  using (invite_id = auth.uid() or invitant_id = auth.uid() or public.is_admin());

revoke all on public.liens_invitation, public.recommandations from anon, authenticated;
grant select on public.liens_invitation, public.recommandations to authenticated;

-- La personne sûre : l'administration (Sarah, Nicolas) ou un talent de WFG,
-- c'est-à-dire un auteur, ou un producteur / autre talent dont le profil
-- n'est ni en attente de validation ni refusé. Un CinéFan n'en est pas une :
-- l'invité d'un invité reste surveillé comme un inscrit direct.
create or replace function public.est_personne_sure(p_profile uuid)
returns boolean
language sql stable security definer set search_path to ''
as $$
  select public.is_admin(p_profile)
      or exists (
        select 1 from public.profiles p
         where p.id = p_profile
           and (p.category = 'auteur'
                or (p.category in ('producteur', 'talent')
                    and p.validation_status in ('validee', 'non_requise')))
      );
$$;

-- Recommandé = invité par une personne sûre (regardé au moment de l'avis :
-- un invitant refusé depuis ne couvre plus ses invités).
create or replace function public.est_recommande(p_profile uuid)
returns boolean
language sql stable security definer set search_path to ''
as $$
  select exists (
    select 1 from public.recommandations r
     where r.invite_id = p_profile
       and r.invitant_id is not null
       and public.est_personne_sure(r.invitant_id)
  );
$$;

revoke all on function public.est_personne_sure(uuid), public.est_recommande(uuid) from public, anon, authenticated;
grant execute on function public.est_personne_sure(uuid), public.est_recommande(uuid) to service_role;

-- L'inscription : le serveur glisse l'invitant (« invite_par ») dans les
-- métadonnées du compte, le déclencheur pose la recommandation. Rien de tout
-- cela ne doit jamais empêcher une inscription.
create or replace function public.handle_new_user()
 returns trigger
 language plpgsql
 security definer
 set search_path to ''
as $function$
declare
  role_slug   text;
  reader_code text;
  code_row    public.reader_invite_codes;
  v_category  public.profile_category;
  v_first     text;
  v_last      text;
  v_full      text;
  v_invitant  uuid;
begin
  v_category := nullif(new.raw_user_meta_data ->> 'category', '')::public.profile_category;
  v_first    := nullif(trim(new.raw_user_meta_data ->> 'first_name'), '');
  v_last     := nullif(trim(new.raw_user_meta_data ->> 'last_name'), '');
  v_full     := coalesce(
    nullif(trim(new.raw_user_meta_data ->> 'full_name'), ''),
    nullif(trim(concat_ws(' ', v_first, v_last)), '')
  );

  insert into public.profiles (id, full_name, first_name, last_name, category, validation_status)
  values (
    new.id,
    v_full,
    v_first,
    v_last,
    v_category,
    (case
       when v_category in ('producteur', 'talent') then 'en_attente'
       else 'non_requise'
     end)::public.profile_validation_status
  )
  on conflict (id) do update
    set category = excluded.category,
        validation_status = excluded.validation_status;

  if new.raw_user_meta_data ? 'roles' then
    for role_slug in
      select jsonb_array_elements_text(new.raw_user_meta_data -> 'roles')
    loop
      insert into public.profile_roles (profile_id, role_slug)
      values (new.id, role_slug)
      on conflict do nothing;
    end loop;
  end if;

  -- Qui l'a invité (0505).
  begin
    v_invitant := nullif(new.raw_user_meta_data ->> 'invite_par', '')::uuid;
    if v_invitant is not null and v_invitant <> new.id
       and exists (select 1 from public.profiles p where p.id = v_invitant) then
      insert into public.recommandations (invite_id, invitant_id)
      values (new.id, v_invitant)
      on conflict (invite_id) do nothing;
    end if;
  exception when others then
    null;
  end;

  reader_code := new.raw_user_meta_data ->> 'reader_code';
  if reader_code is not null then
    select * into code_row
    from public.reader_invite_codes
    where code = reader_code
      and is_active
      and (max_uses is null or use_count < max_uses)
    for update;

    if found then
      insert into public.profile_roles (profile_id, role_slug)
      values (new.id, 'lecteur')
      on conflict do nothing;

      insert into public.reader_profiles (profile_id)
      values (new.id)
      on conflict do nothing;

      insert into public.reader_invite_redemptions (code, profile_id)
      values (reader_code, new.id);

      update public.reader_invite_codes
      set use_count = use_count + 1,
          is_active = case
            when max_uses is not null and use_count + 1 >= max_uses then false
            else is_active
          end
      where code = reader_code;
    end if;
  end if;

  return new;
end;
$function$;

notify pgrst, 'reload schema';
