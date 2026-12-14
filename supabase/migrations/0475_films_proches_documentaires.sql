-- Bouton « Documentaires » de Films proches (Sarah, 14/12/2026) : seulement les
-- films relevés sur dokweb, y compris ceux qui étaient déjà dans la base.
do $maj$
declare
  f regprocedure := 'public.films_proches(uuid, text[], integer, text, boolean, boolean)';
  def text := pg_get_functiondef(f);
  neuf text;
begin
  if def like '%films_contacts%' then return; end if;
  neuf := replace(def, 'or (p_origine = ''series'' and f.source = ''tmdb-serie''))',
    'or (p_origine = ''series'' and f.source = ''tmdb-serie'')
      or (p_origine = ''documentaires'' and exists (select 1 from films_contacts fc where fc.film_id = f.id and fc.source = ''dokweb''))
      or (p_origine = ''documentaires'' and f.source = ''dokweb''))');
  if neuf = def then raise exception 'films_proches : ligne introuvable'; end if;
  execute neuf;
end;
$maj$;
