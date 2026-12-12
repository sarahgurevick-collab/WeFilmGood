import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";

type Facture = {
  id: string;
  numero: string;
  tarif_cents: number;
  created_at: string;
  reader_id: string;
  note: string | null;
  type_document: "facture" | "note_honoraires";
};

/** Les deux titres possibles du document, au choix du lecteur (21/11). */
export const TITRES = {
  facture: "Facture lecture",
  note_honoraires: "Note d’honoraires lecture",
} as const;

type Ligne = { id: string; submitted_at: string; project: { title: string } | null };

/**
 * Tout ce qui figure sur la facture d'un lecteur : la page et le PDF
 * lisent ici la même chose. `null` si le visiteur n'y a pas droit (la base
 * ne la montre qu'au lecteur lui-même et à l'administration).
 */
export async function lireFacture(id: string) {
  const supabase = await createClient();

  const { data: facture } = await supabase
    .from("reader_invoices")
    .select("id, numero, tarif_cents, created_at, reader_id, note, type_document")
    .eq("id", id)
    .maybeSingle<Facture>();

  if (!facture) return null;

  const [{ data: lignes }, { data: profil }, { data: prive }] = await Promise.all([
    supabase
      .from("reading_reports")
      .select("id, submitted_at, project:projects(title)")
      .eq("invoice_id", id)
      .order("submitted_at")
      .returns<Ligne[]>(),
    supabase
      .from("profiles")
      .select("full_name, city, country")
      .eq("id", facture.reader_id)
      .maybeSingle<{ full_name: string | null; city: string | null; country: string | null }>(),
    supabase
      .from("profile_private_details")
      .select("address, postal_code")
      .eq("profile_id", facture.reader_id)
      .maybeSingle<{ address: string | null; postal_code: string | null }>(),
  ]);

  // Les anciennes fiches (WFG 1) portées sur cette facture : leur table
  // n'est lisible que de l'administration, on la lit donc côté serveur —
  // la facture, elle, vient d'être lue avec les droits du visiteur.
  const service = createAdminClient();
  const { data: anciennes } = service
    ? await service
        .from("legacy_reading_reports")
        .select("legacy_review_id, read_at, project:projects(title)")
        .eq("invoice_id", id)
        .order("read_at")
        .returns<
          { legacy_review_id: number; read_at: string | null; project: { title: string } | null }[]
        >()
    : { data: null };
  const toutes = [
    ...(anciennes ?? []).map((a) => ({
      id: `ancienne-${a.legacy_review_id}`,
      date: a.read_at,
      titre: a.project?.title ?? "—",
    })),
    ...(lignes ?? []).map((l) => ({
      id: l.id,
      date: l.submitted_at as string | null,
      titre: l.project?.title ?? "—",
    })),
  ];

  const nb = toutes.length;
  const total = (nb * facture.tarif_cents) / 100;
  const euros = (c: number) => (c / 100).toLocaleString("fr-FR", { minimumFractionDigits: 2 });

  return { facture, profil, prive, toutes, nb, total, euros };
}

export type FactureLue = NonNullable<Awaited<ReturnType<typeof lireFacture>>>;
