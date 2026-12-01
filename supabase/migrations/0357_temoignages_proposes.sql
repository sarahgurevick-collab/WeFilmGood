-- Les témoignages écrits par les membres (Sarah, 01/12/2026). L'onglet
-- « Témoignages » du Menu sert à rédiger le sien ; rien n'est publié avant
-- que Sarah le valide en admin. Un membre n'a qu'UN témoignage : s'il en a
-- déjà un, le nouveau le remplace — une fois validé ; l'ancien reste en
-- ligne jusque-là.
--
-- Le témoignage publié reste dans profiles (testimonial +
-- testimonial_is_public, lus par la vue temoignages_publics). Celui qui
-- attend est ici, une ligne par membre au plus.
create table if not exists public.temoignages_proposes (
  profile_id uuid primary key references public.profiles(id) on delete cascade,
  texte      text not null check (length(btrim(texte)) between 1 and 2000),
  statut     text not null default 'a_valider' check (statut in ('a_valider', 'valide', 'refuse')),
  propose_le timestamptz not null default now(),
  traite_le  timestamptz
);
alter table public.temoignages_proposes enable row level security;
drop policy if exists "chacun lit son témoignage proposé" on public.temoignages_proposes;
create policy "chacun lit son témoignage proposé" on public.temoignages_proposes
  for select using (profile_id = auth.uid() or public.is_admin());
grant select on public.temoignages_proposes to authenticated;

-- Le membre propose (ou remplace sa proposition) : jamais d'écriture directe.
create or replace function public.proposer_temoignage(p_texte text)
returns void
language plpgsql security definer set search_path = public
as $$
declare v_texte text := btrim(coalesce(p_texte, ''));
begin
  if auth.uid() is null then raise exception 'connexion requise'; end if;
  if v_texte = '' then raise exception 'témoignage vide'; end if;
  if length(v_texte) > 2000 then raise exception 'témoignage trop long'; end if;
  insert into temoignages_proposes (profile_id, texte, statut, propose_le, traite_le)
  values (auth.uid(), v_texte, 'a_valider', now(), null)
  on conflict (profile_id) do update
     set texte = excluded.texte, statut = 'a_valider', propose_le = now(), traite_le = null;
end;
$$;
revoke all on function public.proposer_temoignage(text) from public, anon;
grant execute on function public.proposer_temoignage(text) to authenticated;

-- Le témoignage publié ne se change plus depuis le compte du membre :
-- seulement par la validation de l'administration.
create or replace function public.proteger_temoignage()
returns trigger language plpgsql as $$
begin
  if current_user in ('authenticated', 'anon')
     and (new.testimonial is distinct from old.testimonial
          or new.testimonial_is_public is distinct from old.testimonial_is_public) then
    raise exception 'Le témoignage est publié par l''administration';
  end if;
  return new;
end;
$$;
drop trigger if exists proteger_temoignage on public.profiles;
create trigger proteger_temoignage before update on public.profiles
  for each row execute function public.proteger_temoignage();

notify pgrst, 'reload schema';
