import { dessinerFacture } from "../dessiner";
import { lireFacture } from "../lire";

/**
 * Télécharger la facture d'un lecteur en PDF (12/12/2026, pour la
 * comptabilité de Nicolas). La base ne la rend qu'au lecteur lui-même et à
 * l'administration.
 */
export async function GET(_: Request, { params }: { params: Promise<{ id: string }> }) {
  const lue = await lireFacture((await params).id);
  if (!lue) return new Response("Facture introuvable.", { status: 404 });

  const pdf = await dessinerFacture(lue);
  const quoi = lue.facture.type_document === "note_honoraires" ? "Note d’honoraires" : "Facture";
  const jour = new Date(lue.facture.created_at).toLocaleDateString("sv-SE", { timeZone: "Europe/Paris" });
  const nom = `${quoi} ${lue.profil?.full_name ?? ""} ${jour}.pdf`.replace(/[/\\]/g, "-").replace(/\s+/g, " ");

  return new Response(new Uint8Array(pdf), {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `attachment; filename="facture.pdf"; filename*=UTF-8''${encodeURIComponent(nom)}`,
      "Cache-Control": "no-store",
    },
  });
}
