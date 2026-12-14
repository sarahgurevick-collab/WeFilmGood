-- Documentaires relevés sur dokweb.net (Sarah, 14/12/2026) : rangés dans
-- films_cnc (source 'dokweb') pour « Films proches », avec les contacts des
-- sociétés à part. Réservés à l'administration : jamais dans l'orbite d'un
-- projet (sauf film que Sarah ajoute elle-même) ni dans la recherche des membres.
begin;

create table if not exists public.films_contacts (
  id bigint generated always as identity primary key,
  film_id bigint not null references public.films_cnc(id) on delete cascade,
  societe text not null,
  role text,
  emails text[] not null default '{}',
  telephone text,
  adresse text,
  web text,
  page text,
  source text not null default 'dokweb',
  created_at timestamptz not null default now()
);
create index if not exists films_contacts_film_idx on public.films_contacts (film_id);
alter table public.films_contacts enable row level security;
revoke all on public.films_contacts from anon, authenticated;

create or replace function public.films_contacts_des(p_ids bigint[])
returns table(film_id bigint, societe text, emails text[])
language plpgsql stable security definer set search_path to 'public' as $$
begin
  if not public.is_admin() then
    raise exception 'réservé à l''administration';
  end if;
  return query
  select c.film_id, c.societe, c.emails from films_contacts c
   where c.film_id = any(p_ids) and cardinality(c.emails) > 0
   order by c.id;
end;
$$;
revoke all on function public.films_contacts_des(bigint[]) from public, anon;
grant execute on function public.films_contacts_des(bigint[]) to authenticated;

-- Les deux fonctions vues des membres écartent la source 'dokweb'.
do $maj$
declare
  def text;
  neuf text;
begin
  def := pg_get_functiondef('public.calculer_films_proches(uuid)'::regprocedure);
  if def not like '%dokweb%' then
    neuf := replace(def, 'where s.film_id is not null or c.film_id is not null',
                    'where (s.film_id is not null and f.source <> ''dokweb'') or c.film_id is not null');
    if neuf = def then raise exception 'calculer_films_proches : ligne introuvable'; end if;
    execute neuf;
  end if;
  def := pg_get_functiondef('public.chercher_film_par_titre(text)'::regprocedure);
  if def not like '%dokweb%' then
    neuf := replace(def, 'from films_cnc c' || chr(10), 'from films_cnc c where c.source <> ''dokweb''' || chr(10));
    if neuf = def then raise exception 'chercher_film_par_titre : ligne introuvable'; end if;
    execute neuf;
  end if;
end;
$maj$;

commit;
