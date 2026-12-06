-- Les profils en double (06/12/2026, Sarah : « une page en admin où je
-- pourrais voir ces "doubles", les vérifier et un bouton les réunir »).
-- Cas d'origine : Cécile Vargaftig, un profil sans adresse créé en l'ajoutant
-- à l'équipe du Géant d'Odessa cachait la photo posée sur son vrai compte.
--
-- Un « double » = deux profils (ou plus) au même nom, accents, majuscules et
-- espaces mis à part. Les comptes lecteurs n'en sont jamais (règle du 27/11 :
-- lecteur et auteur restent deux comptes), ni les profils anonymisés.
-- « Pas la même personne » range le groupe dans profils_doublons_ecartes : il
-- ne revient que si un nouveau profil au même nom apparaît.
-- « Réunir » (reunir_profils) fait la fusion du 27/11 : tout ce qui pointe
-- vers le profil retiré passe sur le profil gardé, les cases vides du profil
-- gardé sont remplies (photo comprise), la catégorie producteur l'emporte,
-- l'autre adresse va en réserve (profils_autres_adresses, origine
-- fusion_doublons), le profil retiré est noté dans membres_supprimes et
-- sauvegardé entier dans fusions_profils.

create table if not exists public.profils_doublons_ecartes (
  cle text primary key,
  ids uuid[] not null,
  decide_le timestamptz not null default now(),
  decide_par uuid
);
alter table public.profils_doublons_ecartes enable row level security;

create table if not exists public.fusions_profils (
  id bigint generated always as identity primary key,
  garde uuid not null,
  retire uuid not null,
  sauvegarde jsonb not null,
  fait_le timestamptz not null default now(),
  fait_par uuid
);
alter table public.fusions_profils enable row level security;

create or replace function public.cle_nom_double(n text)
returns text
language sql
immutable
set search_path = public, extensions
as $$
  select nullif(lower(public.sans_accent(regexp_replace(btrim(coalesce(n, '')), '\s+', ' ', 'g'))), '')
$$;

create or replace function public.profils_en_double()
returns table(
  cle text, id uuid, full_name text, category text, email text, projets integer,
  avatar_url text, bio boolean, created_at timestamptz, last_sign_in_at timestamptz,
  legacy_user_id integer, adherent boolean
)
language sql
stable security definer
set search_path = public, auth, extensions
as $$
  with p as materialized (
    select pr.*, public.cle_nom_double(pr.full_name) as k
    from public.profiles pr
    where public.is_admin()
      and pr.anonymized_at is null
      and not exists (select 1 from public.reader_profiles r where r.profile_id = pr.id)
  ),
  groupes as (
    select k, array_agg(p.id order by p.id) as ids
    from p where k is not null and k like '% %'
    group by k having count(*) > 1
  ),
  gardes as (
    select g.* from groupes g
    where not exists (
      select 1 from public.profils_doublons_ecartes e
      where e.cle = g.k and g.ids <@ e.ids
    )
  )
  select p.k, p.id, p.full_name, p.category::text, u.email::text,
         (select count(*)::int from public.projects x where x.owner_id = p.id),
         p.avatar_url,
         coalesce(btrim(p.bio), '') <> '' or coalesce(btrim(p.biofilmo), '') <> '',
         p.created_at, u.last_sign_in_at, p.legacy_user_id,
         exists (select 1 from public.memberships m where m.profile_id = p.id and m.status::text = 'active')
  from p
  join gardes g on g.k = p.k
  left join auth.users u on u.id = p.id
$$;

create or replace function public.ecarter_doublon(p_cle text, p_ids uuid[])
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if not public.is_admin() then raise exception 'Réservé à l''administration.'; end if;
  insert into public.profils_doublons_ecartes(cle, ids, decide_par)
  values (p_cle, p_ids, auth.uid())
  on conflict (cle) do update
    set ids = (select array_agg(distinct x) from unnest(profils_doublons_ecartes.ids || excluded.ids) x),
        decide_le = now(), decide_par = excluded.decide_par;
end $$;

create or replace function public.reunir_profils(p_garde uuid, p_retire uuid)
returns void
language plpgsql
security definer
set search_path = public, auth, extensions
as $$
declare
  g public.profiles;
  r public.profiles;
  email_retire text;
  fk record;
  ligne record;
  col text;
  sauvegarde jsonb;
begin
  if not public.is_admin() then raise exception 'Réservé à l''administration.'; end if;
  if p_garde is null or p_retire is null or p_garde = p_retire then raise exception 'Deux profils différents sont nécessaires.'; end if;
  select * into g from public.profiles where id = p_garde for update;
  select * into r from public.profiles where id = p_retire for update;
  if g.id is null or r.id is null then raise exception 'Un des deux profils n''existe plus.'; end if;
  if exists (select 1 from public.reader_profiles where profile_id in (p_garde, p_retire)) then
    raise exception 'Un compte lecteur ne se réunit pas.';
  end if;
  if exists (select 1 from public.admins where profile_id = p_retire) then
    raise exception 'Le profil retiré est un compte de l''administration.';
  end if;
  select email into email_retire from auth.users where id = p_retire;

  sauvegarde := jsonb_build_object(
    'profil', to_jsonb(r),
    'compte', (select jsonb_build_object('email', u.email, 'created_at', u.created_at,
                 'last_sign_in_at', u.last_sign_in_at, 'raw_user_meta_data', u.raw_user_meta_data)
               from auth.users u where u.id = p_retire));

  -- La photo, d'un bloc (adresse, original, cadrage).
  if coalesce(g.avatar_url, '') = '' and coalesce(r.avatar_url, '') <> '' then
    update public.profiles
       set avatar_url = r.avatar_url, avatar_original_path = r.avatar_original_path,
           photo_x = r.photo_x, photo_y = r.photo_y
     where id = p_garde;
  end if;

  -- La catégorie producteur l'emporte (règle du 27/11), avec sa validation.
  if r.category::text = 'producteur' and coalesce(g.category::text, '') <> 'producteur' then
    update public.profiles
       set category = r.category, validation_status = r.validation_status,
           validated_at = r.validated_at, validated_by = r.validated_by
     where id = p_garde;
  elsif g.category is null and r.category is not null then
    update public.profiles set category = r.category where id = p_garde;
  end if;

  -- Les autres cases vides du profil gardé.
  for col in
    select c.column_name from information_schema.columns c
    where c.table_schema = 'public' and c.table_name = 'profiles'
      and c.data_type in ('text', 'integer', 'timestamp with time zone', 'jsonb')
      and c.column_name not in ('id', 'full_name', 'created_at', 'updated_at', 'avatar_url',
        'avatar_original_path', 'photo_x', 'photo_y', 'validated_at', 'validated_by',
        'anonymized_at', 'departed_at', 'departure_reason')
  loop
    execute format(
      'update public.profiles g set %1$I = r.%1$I from public.profiles r
        where g.id = $1 and r.id = $2 and r.%1$I is not null
          and (g.%1$I is null or g.%1$I::text in (%2$L, %3$L, %4$L))
          and r.%1$I::text not in (%2$L, %3$L, %4$L)',
      col, '', '{}', '[]') using p_garde, p_retire;
  end loop;

  -- Tout ce qui pointe vers le profil retiré passe sur le profil gardé ;
  -- une ligne qui ferait doublon chez le profil gardé est retirée.
  for fk in
    select c.conrelid::regclass as t, a.attname as c
    from pg_constraint c
    join pg_attribute a on a.attrelid = c.conrelid and a.attnum = c.conkey[1]
    where c.contype = 'f' and c.confrelid = 'public.profiles'::regclass
      and array_length(c.conkey, 1) = 1
      and c.conrelid <> 'public.profiles'::regclass
    union all
    select 'public.profiles'::regclass, 'validated_by'
  loop
    for ligne in execute format('select ctid from %s where %I = $1', fk.t, fk.c) using p_retire loop
      begin
        execute format('update %s set %I = $1 where ctid = $2', fk.t, fk.c) using p_garde, ligne.ctid;
      exception when unique_violation or check_violation then
        execute format('delete from %s where ctid = $1', fk.t) using ligne.ctid;
      end;
    end loop;
  end loop;

  -- L'autre adresse en réserve (jamais une adresse fictive).
  if email_retire is not null and email_retire not like '%@sans-adresse.invalid'
     and not exists (select 1 from public.profils_autres_adresses
                     where profile_id = p_garde and lower(email) = lower(email_retire))
     and lower(email_retire) <> lower(coalesce((select email from auth.users where id = p_garde), '')) then
    insert into public.profils_autres_adresses(profile_id, email, origine, note)
    values (p_garde, email_retire, 'fusion_doublons', 'Profil en double réuni le ' || to_char(now(), 'DD/MM/YYYY'));
  end if;

  insert into public.membres_supprimes(legacy_user_id, email, nom, motif, supprime_par)
  values (r.legacy_user_id, coalesce(email_retire, p_retire::text), r.full_name,
          'Profil en double réuni avec ' || p_garde::text, auth.uid());

  insert into public.fusions_profils(garde, retire, sauvegarde, fait_par)
  values (p_garde, p_retire, sauvegarde, auth.uid());

  delete from public.profiles where id = p_retire;
  delete from auth.users where id = p_retire;
  update public.profiles set updated_at = now() where id = p_garde;
end $$;

revoke all on function public.profils_en_double() from public, anon;
revoke all on function public.ecarter_doublon(text, uuid[]) from public, anon;
revoke all on function public.reunir_profils(uuid, uuid) from public, anon;
grant execute on function public.profils_en_double() to authenticated;
grant execute on function public.ecarter_doublon(text, uuid[]) to authenticated;
grant execute on function public.reunir_profils(uuid, uuid) to authenticated;
