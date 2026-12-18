import localFont from "next/font/local";

/**
 * Les quatre polices du site, rangées ici (18/12/2026, Sarah : « Oui, copie
 * les quatre polices »).
 *
 * Avant, chaque mise en ligne les téléchargeait chez Google (next/font/google).
 * Le 18/12, Google a renvoyé pour Caveat une adresse inhabituelle
 * (fonts.gstatic.com/l/font?kit=…&skey=…) que la construction ne sait pas
 * lire : toutes les mises en ligne échouaient tant que sa mémoire
 * (.next/version-a ou version-b, dossier cache/turbopack) n'était pas vidée. Retour : étiquette
 * polices-avant-copie-dans-le-site.
 *
 * Les fichiers viennent du dépôt officiel github.com/google/fonts (licence
 * libre OFL, textes à côté), convertis en woff2 :
 * - Nunito : tous ses caractères, graisses 400 à 700 ;
 * - Fredoka : tous ses caractères, gras (700) seulement ;
 * - Caveat (graisses 500 à 600) et Pacifico : alphabets latins (français et
 *   langues d'Europe), sans le cyrillique ni le vietnamien, pour rester
 *   légers.
 *
 * Une seule déclaration par police : les composants l'importent d'ici.
 */
export const nunito = localFont({
  src: "./Nunito.woff2",
  weight: "400 700",
  variable: "--font-sans",
  display: "swap",
});

export const fredoka = localFont({ src: "./Fredoka-Bold.woff2", weight: "700" });

export const caveat = localFont({ src: "./Caveat.woff2", weight: "500 600" });

export const pacifico = localFont({ src: "./Pacifico.woff2", weight: "400", display: "swap" });
