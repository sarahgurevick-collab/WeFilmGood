import { redirect } from "next/navigation";

/**
 * Ancienne page du profil en trois blocs. Depuis le 06/12, « Mon profil »
 * tient sur une seule page (/profil) ; celle-ci y renvoie (Sarah, 07/12 :
 * « J'ai toujours l'ancien modèle » en se mettant à la place d'un membre).
 */
export default function IdentitePage() {
  redirect("/profil");
}
