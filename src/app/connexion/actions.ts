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
  // si la personne met son email dans CinéMatch ») : pas d'écran « Prénom /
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

  redirect(`/connexion?${new URLSearchParams({ nouveau: email, next }).toString()}`);
}
