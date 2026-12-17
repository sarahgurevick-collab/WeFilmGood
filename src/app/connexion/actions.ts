"use server";

import { redirect } from "next/navigation";
import {
  adresseConnue,
  cheminSur,
  compteDUneAdresseEnReserve,
  envoyerLienDeConnexion,
  envoyerLienDInscription,
  rempliParUnRobot,
} from "@/lib/lien-magique";

/**
 * Entrée unique (05/11/2026, Sarah, comme chez Vimeo) : on ne demande que
 * l'adresse email. Déjà un compte → le lien de connexion part tout de suite.
 * Pas encore de compte → second écran, avec prénom et nom (signUp).
 */
/*
 * Les métiers de l'accueil (17/12/2026, Sarah : « avec le métier déjà
 * coché »). Le métier cliqué est coché dans le profil du nouveau membre.
 * « Auteur » est enregistré tout de suite, comme quand on le touche dans
 * « Mon profil ». Un producteur ou un autre talent est seulement
 * présélectionné (`je`) : il doit donner sa référence et confirmer, ce qui
 * envoie son profil en validation.
 */
const METIERS_ACCUEIL: Record<string, { donnees: { category?: string; roles?: string[] }; je?: string }> = {
  auteur: { donnees: { category: "auteur" } },
  realisateur: { donnees: { roles: ["realisateur"] }, je: "talent" },
  producteur: { donnees: { roles: ["producteur"] }, je: "producteur" },
  compositeur: { donnees: { roles: ["compositeur"] }, je: "talent" },
  comedien: { donnees: { roles: ["comedien"] }, je: "talent" },
  autres: { donnees: {}, je: "talent" },
};

export async function continuer(formData: FormData) {
  const email = (formData.get("email") as string)?.trim().toLowerCase();
  const next = cheminSur(formData.get("next") as string);

  if (!email) {
    redirect(
      `/connexion?erreur=${encodeURIComponent("Indique ton adresse email.")}&next=${encodeURIComponent(next)}`,
    );
  }

  // Robot : l'écran habituel, rien d'envoyé.
  if (rempliParUnRobot(formData)) {
    console.warn("Connexion : formulaire rempli par un robot, ignoré");
    redirect(`/connexion?envoye=${encodeURIComponent(email)}`);
  }

  if (await adresseConnue(email)) {
    await envoyerLienDeConnexion(email, next);
    redirect(`/connexion?envoye=${encodeURIComponent(email)}`);
  }

  // Adresse en réserve : le lien part sur cette adresse et ouvre le profil
  // auquel elle est rattachée, au lieu de proposer un nouveau compte.
  const compte = await compteDUneAdresseEnReserve(email);
  if (compte) {
    await envoyerLienDeConnexion(compte, next, email);
    redirect(`/connexion?envoye=${encodeURIComponent(email)}`);
  }

  // « Rejoins les CinéFans » (07/12, Sarah : « exactement le même profil que
  // si la personne met son email dans CinéVibe ») : pas d'écran « Prénom /
  // Nom ». Le profil est réduit à l'adresse, rangé CinéFan (catégorie
  // « cinephile »), et le lien qui l'active part tout de suite. Une adresse
  // déjà connue est passée plus haut : elle garde sa catégorie.
  if (formData.get("comme") === "cinefan") {
    const resultat = await envoyerLienDInscription(email, "", { category: "cinephile" }, next);
    if (!resultat.ok) {
      redirect(`/connexion?erreur=${encodeURIComponent(resultat.erreur)}&next=${encodeURIComponent(next)}`);
    }
    redirect(`/connexion?envoye=${encodeURIComponent(email)}&cree=1`);
  }

  // La case email sous les métiers de l'accueil (17/12, Sarah) : l'email
  // part tout de suite, le prénom et le nom se remplissent dans « Mon
  // profil », après le clic sur le lien.
  if (formData.get("comme") === "pro") {
    const cle = String(formData.get("metier") ?? "");
    const metier = Object.hasOwn(METIERS_ACCUEIL, cle) ? METIERS_ACCUEIL[cle] : null;
    const resultat = await envoyerLienDInscription(
      email,
      "",
      metier?.donnees ?? {},
      `/profil?bienvenue=1${metier?.je ? `&je=${metier.je}&ligne=categorie` : ""}`,
    );
    if (!resultat.ok) {
      redirect(`/connexion?erreur=${encodeURIComponent(resultat.erreur)}&next=${encodeURIComponent(next)}`);
    }
    redirect(`/connexion?envoye=${encodeURIComponent(email)}&cree=1&verifie=1`);
  }

  redirect(`/connexion?${new URLSearchParams({ nouveau: email, next }).toString()}`);
}
