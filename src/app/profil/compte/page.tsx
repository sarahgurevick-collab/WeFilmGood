import { redirect } from "next/navigation";

/**
 * L'ancienne adresse de « Paramètres du profil » (11/12/2026, Sarah : « Il
 * n'y a pas vraiment de compte […] C'est le profil »). Gardée en renvoi :
 * les emails de confirmation d'adhésion déjà envoyés mènent ici pour la
 * facture. Elle pourra disparaître quand ces liens ne serviront plus.
 */
export default async function AncienneAdresse({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const params = new URLSearchParams();
  for (const [cle, valeur] of Object.entries(await searchParams)) {
    for (const v of Array.isArray(valeur) ? valeur : valeur === undefined ? [] : [valeur]) params.append(cle, v);
  }
  const suite = params.toString();
  redirect(`/profil/parametres${suite ? `?${suite}` : ""}`);
}
