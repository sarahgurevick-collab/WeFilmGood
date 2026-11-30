-- Projets à venir (Sarah, 30/11/2026) : « L'auteur dépose. Il clique sur
-- “Envoyer à la lecture” et cela disparaît. Il le voit avant pour vérifier
-- que c'est le bon document. Mais il le voit quelques minutes. »
--
-- Dès que la lecture est payée (retour de HelloAsso, quelques minutes après
-- le clic sur « Envoyer »), le scénario et les documents du projet passent en
-- archive (0348) : l'auteur ne les voit plus, l'administration et le lecteur
-- assigné, si. Un paiement abandonné ne cache rien : l'auteur garde son texte
-- et peut recommencer.

create or replace function public.archiver_textes_a_l_envoi()
returns trigger
language plpgsql
security definer
set search_path to 'public'
as $$
begin
  if new.status = 'payee' and (tg_op = 'INSERT' or old.status is distinct from 'payee') then
    update public.project_files
       set archive_maison = true
     where project_id = new.project_id
       and kind in ('scenario', 'document')
       and not archive_maison;
  end if;
  return new;
end;
$$;

drop trigger if exists archiver_textes_a_l_envoi on public.lecture_demandes;
create trigger archiver_textes_a_l_envoi
  after insert or update of status on public.lecture_demandes
  for each row execute function public.archiver_textes_a_l_envoi();
