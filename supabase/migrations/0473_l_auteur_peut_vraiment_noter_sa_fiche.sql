-- =====================================================================
-- L'auteur peut enfin noter une fiche faite sur WFG 2 (14/12/2026).
--
-- Les règles des notes cherchaient la fiche dans reading_reports, une table
-- que l'auteur n'a pas le droit de lire (le lecteur y est nommé) : elles
-- répondaient toujours non. Aucune note d'auteur n'a jamais pu être
-- enregistrée, sans message d'erreur à l'écran (constaté le 14/12 sur
-- « Tentacles of Time »). La vérification passe par une fonction qui
-- répond seulement oui ou non, sans ouvrir la table.
-- =====================================================================
create or replace function public.est_ma_fiche_validee(p_report_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.reading_reports r
    join public.projects p on p.id = r.project_id
    where r.id = p_report_id
      and p.owner_id = auth.uid()
      and r.status = 'validee_admin');
$$;
revoke all on function public.est_ma_fiche_validee(uuid) from public, anon;
grant execute on function public.est_ma_fiche_validee(uuid) to authenticated;

drop policy if exists "l'auteur note la fiche validée de son projet" on public.reading_report_ratings;
create policy "l'auteur note la fiche validée de son projet" on public.reading_report_ratings
  for insert to authenticated
  with check (rated_by = auth.uid() and public.est_ma_fiche_validee(reading_report_id));

drop policy if exists "l'auteur change sa note" on public.reading_report_ratings;
create policy "l'auteur change sa note" on public.reading_report_ratings
  for update to authenticated
  using (public.est_ma_fiche_validee(reading_report_id))
  with check (rated_by = auth.uid() and public.est_ma_fiche_validee(reading_report_id));

drop policy if exists "notation lisible par le lecteur, l'auteur et l'admin" on public.reading_report_ratings;
create policy "notation lisible par le lecteur, l'auteur et l'admin" on public.reading_report_ratings
  for select to authenticated
  using (
    public.is_admin()
    or public.est_ma_fiche_validee(reading_report_id)
    or exists (select 1 from public.reading_reports r
               where r.id = reading_report_ratings.reading_report_id and r.reader_id = auth.uid()));
notify pgrst, 'reload schema';
