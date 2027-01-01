-- Le suivi de l'email de vœux aux anciens adhérents de la Maison des
-- Scénaristes (01/01/2027, Sarah : « ajoute le suivi de cet email dans
-- l'administration »). La liste des profils créés depuis les anciennes boîtes
-- de la Maison (0215-0216), avec ce qu'ils ont rempli depuis ; l'état de
-- l'email est lu chez Brevo par la page (étiquette voeux-adherents-maison).
create or replace function public.adherents_maison_suivi()
 returns table(profile_id uuid, nom text, email text, annee integer, categorie text,
               bio boolean, photo boolean, lieu boolean, venu_le timestamptz)
 language sql
 stable security definer
 set search_path to ''
as $fn$
  select p.id, p.full_name, u.email::text,
         (select max(a.annee)::integer from public.adhesions_maison a where a.profile_id = p.id),
         p.category::text,
         nullif(trim(p.biofilmo), '') is not null,
         p.avatar_url is not null,
         nullif(trim(p.city), '') is not null and nullif(trim(p.country), '') is not null,
         u.last_sign_in_at
    from public.profiles p
    join auth.users u on u.id = p.id
   where public.is_admin()
     and u.raw_user_meta_data->>'imported_from' in ('boite_cm', 'boite_lm')
     and p.anonymized_at is null and p.departed_at is null
     and u.email not like '%@sans-adresse.invalid'
   order by lower(p.full_name);
$fn$;
revoke all on function public.adherents_maison_suivi() from public, anon;
grant execute on function public.adherents_maison_suivi() to authenticated;
notify pgrst, 'reload schema';
