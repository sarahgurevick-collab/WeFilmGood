-- Profils en double : le profil gardé garde sa catégorie (09/12/2026).
-- Sarah : « J'ai fait le choix "auteur" mais j'ai remarqué que tu allais
-- contre ma volonté à cause de cette ancienne règle. Là, j'avais besoin de
-- la court-circuiter » — le talent ne travaille plus dans la société, son
-- adresse de producteur ne lui arrive plus. La page propose toujours le
-- producteur en premier ; si elle clique sur l'autre profil, c'est lui qui
-- reste, avec sa catégorie. Le métier Scénariste est toujours ajouté (0378).
CREATE OR REPLACE FUNCTION public.reunir_profils(p_garde uuid, p_retire uuid)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'auth', 'extensions'
AS $function$
declare
  g public.profiles;
  r public.profiles;
  email_retire text;
  fk record;
  ligne record;
  col text;
  sauvegarde jsonb;
  legacy_deplace boolean := false;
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

  -- Le profil gardé garde SA catégorie (09/12) : c'est le choix de Sarah sur
  -- la page qui décide. Avant, la catégorie producteur du profil retiré
  -- l'emportait (règle du 27/11) et défaisait son choix quand elle gardait
  -- l'auteur. Seul un profil gardé sans catégorie reprend celle de l'autre,
  -- avec sa validation si c'est un producteur.
  if g.category is null and r.category is not null then
    update public.profiles set category = r.category where id = p_garde;
    if r.category::text = 'producteur' then
      update public.profiles
         set validation_status = r.validation_status, validated_at = r.validated_at, validated_by = r.validated_by
       where id = p_garde;
    end if;
  end if;

  -- L'identifiant WFG 1 est unique : il passe d'un profil à l'autre.
  if g.legacy_user_id is null and r.legacy_user_id is not null then
    update public.profiles set legacy_user_id = null where id = p_retire;
    update public.profiles set legacy_user_id = r.legacy_user_id where id = p_garde;
    legacy_deplace := true;
  end if;
  if g.legacy_id is null and r.legacy_id is not null then
    update public.profiles set legacy_id = null where id = p_retire;
    update public.profiles set legacy_id = r.legacy_id where id = p_garde;
  end if;

  -- Un producteur et un auteur réunis : le profil gardé est aussi scénariste.
  if (g.category::text = 'producteur' and r.category::text = 'auteur')
     or (g.category::text = 'auteur' and r.category::text = 'producteur') then
    insert into public.profile_roles(profile_id, role_slug)
    values (p_garde, 'scenariste') on conflict do nothing;
  end if;

  -- Les autres cases vides du profil gardé.
  for col in
    select c.column_name from information_schema.columns c
    where c.table_schema = 'public' and c.table_name = 'profiles'
      and c.data_type in ('text', 'integer', 'timestamp with time zone', 'jsonb')
      and c.column_name not in ('id', 'full_name', 'created_at', 'updated_at', 'avatar_url',
        'avatar_original_path', 'photo_x', 'photo_y', 'validated_at', 'validated_by',
        'anonymized_at', 'departed_at', 'departure_reason', 'legacy_user_id', 'legacy_id')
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
  values (case when legacy_deplace then null else r.legacy_user_id end, coalesce(email_retire, p_retire::text), r.full_name,
          'Profil en double réuni avec ' || p_garde::text, auth.uid());

  insert into public.fusions_profils(garde, retire, sauvegarde, fait_par)
  values (p_garde, p_retire, sauvegarde, auth.uid());

  delete from public.profiles where id = p_retire;
  delete from auth.users where id = p_retire;
  update public.profiles set updated_at = now() where id = p_garde;
end $function$;
