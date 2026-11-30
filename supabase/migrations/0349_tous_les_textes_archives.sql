-- Tous les textes déjà déposés sont archivés (Sarah, 30/11/2026) : « AUCUN
-- talent ne voit plus ses textes. RIEN. Ils ont été déposés et analysés.
-- C'est TERMINÉ. TOUT EST ARCHIVÉ. »
--
-- Tous les scénarios et documents existants passent en archive_maison (0348) :
-- seule l'administration les voit ; les lecteurs assignés gardent leur accès.
-- Un auteur qui revient dépose un nouveau scénario, qui suit les règles
-- habituelles (visible de lui tant qu'il n'est pas parti en lecture).
--
-- Au moment de l'archivage, 11 projets avaient un scénario déposé après le
-- 15/11 sans demande de lecture : Behave, Hadji, L'étoile filante, Le Bracelet,
-- Le Système, Les Héroïques, LES MAINS, PALIMPSESTE, PARIS CODE BARRE,
-- Roméo et Juliette... et Arthur, Un feu dans le désert. Leurs auteurs devront
-- redéposer le scénario pour l'envoyer en lecture.

update public.project_files
   set archive_maison = true
 where kind in ('scenario', 'document')
   and not archive_maison
   and uploaded_at < '2026-11-30 12:00+00';
