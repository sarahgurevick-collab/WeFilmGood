-- La logline et le synopsis ne se lisent plus en direct dans la base
-- (01/01/2027, Sarah : « Oui, ferme la lecture directe des projets d'abord »).
-- Un compte adhérent pouvait lire d'un coup les 5 257 loglines et les 769
-- synopsis. Désormais, ces deux colonnes ne sortent que par cette fonction,
-- une fiche à la fois : l'auteur, l'administration, le lecteur attribué, ou
-- un membre qui a ouvert la fiche (plafond de 0531).
create or replace function public.textes_du_projet(p_project uuid)
returns table (logline text, synopsis text)
language sql stable security definer set search_path = public as $$
  select p.logline, p.synopsis
  from projects p
  where p.id = p_project
    and auth.uid() is not null
    and (
      public.is_admin()
      or p.owner_id = auth.uid()
      or exists (select 1 from reading_assignments a where a.project_id = p.id and a.reader_id = auth.uid()
                 and a.status in ('proposee', 'en_cours', 'rendue'))
      or (p.is_public
          and (public.lit_les_fiches() or public.projet_ouvert_ou_equipe(p.id))
          and public.fiche_ouverte(p.id))
    );
$$;
revoke all on function public.textes_du_projet(uuid) from public, anon;
grant execute on function public.textes_du_projet(uuid) to authenticated, service_role;

-- Les deux colonnes sont retirées de la lecture directe ; toutes les autres restent.
-- ATTENTION : une colonne ajoutée plus tard à « projects » doit recevoir son
-- « grant select (colonne) on public.projects to authenticated, anon », sinon
-- les pages ne la lisent pas.
do $$
declare
  colonnes text;
begin
  select string_agg(quote_ident(column_name), ', ' order by ordinal_position) into colonnes
  from information_schema.columns
  where table_schema = 'public' and table_name = 'projects' and column_name not in ('logline', 'synopsis');
  execute 'revoke select on public.projects from authenticated, anon';
  execute format('grant select (%s) on public.projects to authenticated, anon', colonnes);
end $$;
