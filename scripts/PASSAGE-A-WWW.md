# Donner www.wefilmgood.com au nouveau site

**FAIT le 18/12/2026** avec Sarah : www ouvert à 8 h 30, essais de Sarah réussis (connexion, Google, projet, PDF, vidéo,
photo, paiement), app. renvoyé vers www vers 10 h. Reste : la partie « Dans les jours qui suivent ».

## Ce qui ne bouge pas

- **wefilmgood.com (sans www) reste chez o2switch** : c'est lui qui reçoit les emails (MX). Ne changer QUE `www`.
  Son .htaccess envoie déjà vers www : `wefilmgood.com/x` → `www.wefilmgood.com/x`.
- supabase., meet., news. : inchangés. Google revient sur supabase., donc rien à changer chez Google.
- Les tâches de nuit et HelloAsso continuent d'appeler `app.wefilmgood.com/api/…` : app. laisse passer /api.
- Les comptes, projets et fichiers.

## Ce que les membres verront

- app. mène à www, page par page : les liens des emails déjà envoyés marchent.
- **Les membres connectés devront se reconnecter une fois** (nouvelle adresse = nouvelle connexion).
- Le site s'installe toujours comme une application sur le téléphone (vérifié sur une version d'essai en www, 17/12).
  Celle déjà installée depuis app. est à supprimer et à réinstaller depuis www.

## La veille

1. FAIT le 17/12 avec Sarah : `sudo bash scripts/ouvrir-www.sh essai`, réglages relus, bons. À refaire seulement si
   la configuration nginx d'app. change d'ici là.
2. (Sauté : DNS changé directement le 17/12.) cPanel o2switch → Zone Editor → wefilmgood.com → `www` : baisser le TTL de 14400 à 300.
3. Vérifier la sauvegarde de la nuit.

## Le jour J

1. **FAIT le 17/12.** DNS (cPanel, Zone Editor) : remplacer le CNAME `www → wefilmgood.com` par un **A `www → 72.61.16.224`**, TTL 300.
   De là jusqu'à l'étape 2, www peut afficher une alerte de certificat (il affichait « fermé »).
2. `sudo bash scripts/ouvrir-www.sh ouvrir` : refuse de partir tant que le DNS n'est pas à jour partout.
3. **Connexion** : dans `/srv/supabase/.env` (le copier avant)
   `SITE_URL=https://www.wefilmgood.com` et `ADDITIONAL_REDIRECT_URLS=https://app.wefilmgood.com/**`,
   puis `cd /srv/supabase && docker compose up -d --no-deps auth`.
4. **Site** : ajouter `NEXT_PUBLIC_SITE_URL=https://www.wefilmgood.com` dans `.env.local`, `npm run build` (si la
   police Caveat échoue, recommencer : Google passager, vu le 17/12),
   `sudo systemctl restart wefilmgood-app.service`.
5. **Essais sur www** : accueil, lien par email, Google, un projet, un PDF, une vidéo, l'envoi d'une photo,
   un paiement HelloAsso jusqu'à la page de paiement, un email reçu (ses liens disent www), /robots.txt, /sitemap.xml,
   /project-sheet/4412, /membership, /assets/img/logo_wfg.png (→ ancien.), wefilmgood.com sans www.
6. `sudo bash scripts/ouvrir-www.sh renvoyer` : app. mène à www.

## Dans les jours qui suivent

- FAIT le 18/12 : certificat de wefilmgood.com refait chez o2switch pour wefilmgood.com + mail.wefilmgood.com,
  sans www (expire le 18/03/2027, renouvelé seul par o2switch).
- FAIT le 18/12 : Google Search Console (propriété Domaine wefilmgood.com, sitemap envoyé ; ligne TXT google-site-verification à garder chez o2switch).
- FAIT le 18/12 : TTL de www remis à 14400.
- FAIT le 18/12 : ancien.wefilmgood.com fermé aux moteurs (robots.txt « Disallow: / » + en-tête « X-Robots-Tag: noindex,
  nofollow » pour l'hôte ancien dans ~/wefilmgood.com/.htaccess ; copies dans ~/wfg-backups/*-avant-noindex-2026-12-18).
- Ne jamais retirer les renvois (app., /assets, src/data/anciennes-adresses.ts).
- `scripts/renvoi-ancien-site.htaccess` ne sert plus : l'ancien www ne passe plus par o2switch.

## Revenir en arrière

1. `sudo bash scripts/ouvrir-www.sh retour` (app. comme avant).
2. DNS : remettre `www` en CNAME vers `wefilmgood.com`.
3. Retirer `NEXT_PUBLIC_SITE_URL` de `.env.local`, reconstruire, redémarrer ; remettre `/srv/supabase/.env` et relancer auth.

Attention : les renvois app. → www sont définitifs (301), les navigateurs les retiennent. Ne faire l'étape 6 qu'une fois
www testé.
