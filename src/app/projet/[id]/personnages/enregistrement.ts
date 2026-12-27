import { unstable_rethrow } from "next/navigation";
import { enregistrerUnPersonnage } from "./actions";
import { contenu } from "./contenu";

/**
 * Ce que contenait chaque cadre déjà enregistré à l'ouverture de la page
 * (rempli par ToutEnregistrer). Sert à n'envoyer que les cadres modifiés :
 * un personnage repris de WFG 1 peut avoir une valeur absente des listes,
 * qu'un enregistrement effacerait.
 */
export const depart = new Map<HTMLFormElement, string>();

export function noterDepart() {
  document.querySelectorAll<HTMLFormElement>("form[data-personnage]").forEach((f) => {
    if (f.querySelector('input[name="character_id"]')) depart.set(f, contenu(f));
  });
}

/**
 * Enregistre, un par un, chaque cadre modifié et chaque nouveau personnage
 * qui a un nom (un cadre ouvert puis laissé vide est ignoré). Renvoie le
 * message d'erreur, ou null si tout est passé.
 */
export async function enregistrerLesModifies(exclure?: HTMLFormElement): Promise<string | null> {
  const aEnvoyer = Array.from(document.querySelectorAll<HTMLFormElement>("form[data-personnage]")).filter((f) => {
    if (f === exclure) return false;
    const avant = depart.get(f);
    if (avant !== undefined) return contenu(f) !== avant;
    return !!f.querySelector<HTMLInputElement>('input[name="name"]')?.value.trim();
  });
  // Un nom effacé : le navigateur le signale sur le cadre concerné.
  for (const f of aEnvoyer) {
    if (!f.reportValidity()) return "Le nom du personnage est obligatoire.";
  }
  for (const f of aEnvoyer) {
    let erreur: string | undefined;
    try {
      ({ erreur } = await enregistrerUnPersonnage(new FormData(f)));
    } catch (e) {
      // L'envoi lui-même a échoué (photo trop lourde, connexion coupée) : sans
      // ceci, le bouton restait sur « Enregistrement… » sans rien dire (27/12).
      unstable_rethrow(e);
      const photo = f.querySelector<HTMLInputElement>('input[type="file"][name="photo"]')?.files?.length;
      erreur = photo
        ? "Le portrait n'a pas pu être enregistré. Réessaie, ou écris-nous."
        : "Le personnage n'a pas pu être enregistré. Réessaie, ou écris-nous.";
    }
    if (erreur) {
      f.scrollIntoView({ behavior: "smooth", block: "start" });
      const nom = f.querySelector<HTMLInputElement>('input[name="name"]')?.value.trim();
      return nom ? `${nom} : ${erreur}` : erreur;
    }
    // Déjà enregistré : s'il faut recommencer après une erreur, il ne repart pas.
    depart.set(f, contenu(f));
  }
  return null;
}

/**
 * Tout est passé : la page se recharge (les fiches vides ouvertes avec « + »
 * disparaissent) et chaque cadre affiche « Enregistré. ». L'ancre ramène au
 * cadre dont on a cliqué le bouton.
 */
export function recharger(projectId: string, ancre?: string) {
  // Dans « Mes projets » (04/12), les cadres portent un champ « retour » : on y reste.
  const ici = document.querySelector('form[data-personnage] input[name="retour"]')
    ? `/mes-projets?projet=${projectId}&ligne=personnages&enregistre=tous`
    : `/projet/${projectId}/personnages?enregistre=tous`;
  const dejaLa = window.location.pathname + window.location.search === ici;
  // eslint-disable-next-line @next/next/no-location-assign-relative-destination
  window.location.assign(`${ici}${ancre ? `#${ancre}` : ""}`);
  // Même adresse, seule l'ancre change : le navigateur ne recharge pas de lui-même.
  if (ancre && dejaLa) window.location.reload();
}
