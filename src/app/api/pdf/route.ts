import { createAdminClient } from "@/lib/supabase/admin";
import { dechiffrer, lireLienPdf } from "@/lib/coffre";

/**
 * Ouvre un PDF du coffre (09/12/2026, Sarah). Les PDF sont rangés chiffrés :
 * le stockage ne peut plus les servir lui-même, c'est le site qui les
 * déchiffre ici.
 *
 * L'adresse est fabriquée par la page qui a déjà décidé que la personne a le
 * droit de lire ce fichier (lienPdf, dans lib/coffre). Elle porte une
 * signature et une heure de fin : comme l'ancien lien signé du stockage,
 * elle est bonne une heure et ne se devine pas.
 */
export async function GET(request: Request) {
  const lien = lireLienPdf(new URL(request.url).searchParams);
  const service = createAdminClient();
  if (!lien || !service) return new Response(null, { status: 404 });

  const { data: fichier } = await service.storage.from("scenarios").download(lien.chemin);
  if (!fichier) return new Response(null, { status: 404 });
  const clair = dechiffrer(Buffer.from(await fichier.arrayBuffer()));
  if (!clair) {
    console.error("PDF du coffre illisible :", lien.chemin);
    return new Response(null, { status: 500 });
  }

  const nom = lien.nom || "document.pdf";
  // Le nom peut porter des accents : forme simple + forme complète (RFC 5987).
  const simple = nom.normalize("NFD").replace(/[^\x20-\x7e]/g, "").replace(/["\\]/g, "") || "document.pdf";
  const disposition = `${lien.nom ? "attachment" : "inline"}; filename="${simple}"; filename*=UTF-8''${encodeURIComponent(nom)}`;
  return new Response(new Uint8Array(clair), {
    headers: {
      "Content-Type": fichier.type && fichier.type !== "application/octet-stream" ? fichier.type : "application/pdf",
      "Content-Length": String(clair.length),
      "Content-Disposition": disposition,
      "Cache-Control": "private, no-store",
      "X-Robots-Tag": "noindex",
    },
  });
}
