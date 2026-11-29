-- 29/11/2026, Sarah : « Laisse le pays où ils habitent dans le cadre admin.
-- C'est plus juste. Par contre est-ce que tu peux garder en mémoire,
-- associé au profil du talent, le pays de ses origines. Cela pourrait être
-- pris en compte dans les statistiques sur le globe. »
-- country reste le pays où le talent habite. pays_origine = pays de
-- naissance, ou celui où il a grandi, ou ses origines (code à deux lettres).
-- Rempli d'après la bio (source 'bio', avec la phrase qui l'a donné) ;
-- une erreur n'est pas grave, le talent pourra la corriger.
alter table public.profiles
  add column if not exists pays_origine text,
  add column if not exists pays_origine_source text,
  add column if not exists pays_origine_extrait text;
