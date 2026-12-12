"use server";

import { createHash } from "node:crypto";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";

const PAGE = "/admin/lecteurs/factures-payees";

/** Le nom d'un fichier sans ce que le Drive ou le Mac modifient au passage
 * (accents décomposés, apostrophes remplacées, espaces, « (1) »). */
function nomCompare(nom: string) {
  return nom
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/ ?\(\d+\)(?=\.[a-z0-9]+$)/i, "")
    .toLowerCase()
    .replace(/[^a-z0-9]/g, "");
}

/** Sarah range aussi les avis de virement (« virt », « vir », « AvisDOperation ») et les RIB. */
function natureDe(nom: string) {
  if (/(^|[^a-z])(rib|iban)([^a-z]|$)/i.test(nom)) return "rib";
  if (/^\s*(virt|vrit|virement|vir(?![a-z]))/i.test(nom)) return "virement";
  if (/avis.?d.?op/i.test(nom)) return "virement";
  return "facture";
}

/**
 * Range une ou plusieurs anciennes factures de lecteurs (12/12/2026) : le
 * document d'origine va dans le bucket factures-lecteurs, une ligne par
 * fichier. Le lecteur et le mois saisis valent pour tous les fichiers de
 * l'envoi ; laissés vides, ils se complètent plus tard. Un fichier déjà
 * rangé (même empreinte) est ignoré. Un fichier attendu (ligne annoncée sans
 * document, 0411) se range sur sa ligne, d'après son nom.
 */
export async function ajouterAnciennesFactures(formData: FormData) {
  const supabase = await createClient();
  const { data: isAdmin } = await supabase.rpc("is_admin");
  if (!isAdmin) redirect("/");
  const admin = createAdminClient();
  if (!admin) redirect(PAGE);

  const lecteur = ((formData.get("lecteur") as string) ?? "").trim() || null;
  // Champ « mois » du navigateur : AAAA-MM.
  const m = /^(\d{4})-(\d{2})$/.exec((formData.get("mois") as string) ?? "");
  const annee = m ? Number(m[1]) : null;
  const mois = m ? Number(m[2]) : null;

  const fichiers = formData
    .getAll("fichiers")
    .filter((f): f is File => f instanceof File && f.size > 0);

  const { data: sansFichier } = await admin
    .from("anciennes_factures_lecteurs")
    .select("id, fichier_nom")
    .is("fichier", null);
  const attendues = new Map(
    (sansFichier ?? []).map((a) => [nomCompare(a.fichier_nom), a.id as string]),
  );

  // Le nom choisi dans la liste désigne un profil, s'il n'y en a qu'un.
  let lecteurId: string | null = null;
  if (lecteur) {
    const { data: profils } = await admin
      .from("profile_roles")
      .select("profile_id, profile:profiles!inner(full_name)")
      .eq("role_slug", "lecteur")
      .eq("profile.full_name", lecteur);
    if (profils?.length === 1) lecteurId = profils[0].profile_id;
  }

  let ajoutees = 0;
  let dejaLa = 0;
  for (const f of fichiers) {
    const donnees = Buffer.from(await f.arrayBuffer());
    const empreinte = createHash("sha256").update(donnees).digest("hex");
    const { data: existe } = await admin
      .from("anciennes_factures_lecteurs")
      .select("id")
      .eq("empreinte", empreinte)
      .maybeSingle();
    if (existe) {
      dejaLa += 1;
      continue;
    }
    const extension = (/\.([a-z0-9]{1,5})$/i.exec(f.name)?.[1] ?? "bin").toLowerCase();
    const chemin = `${empreinte.slice(0, 16)}.${extension}`;
    const { error } = await admin.storage
      .from("factures-lecteurs")
      .upload(chemin, donnees, {
        contentType: f.type || "application/octet-stream",
        upsert: true,
      });
    if (error) {
      console.error("Ancienne facture refusée :", f.name, error.message);
      continue;
    }
    const cle = nomCompare(f.name);
    const attendue = attendues.get(cle);
    const { error: erreurLigne } = attendue
      ? await admin
          .from("anciennes_factures_lecteurs")
          .update({ fichier: chemin, empreinte })
          .eq("id", attendue)
      : await admin.from("anciennes_factures_lecteurs").insert({
          lecteur,
          reader_id: lecteurId,
          annee,
          mois,
          fichier: chemin,
          fichier_nom: f.name,
          nature: natureDe(f.name),
          empreinte,
        });
    if (!erreurLigne) attendues.delete(cle);
    if (erreurLigne) {
      console.error("Ancienne facture non rangée :", f.name, erreurLigne.message);
      continue;
    }
    ajoutees += 1;
  }

  revalidatePath(PAGE);
  redirect(`${PAGE}?ajoutees=${ajoutees}&deja=${dejaLa}&recues=${fichiers.length}`);
}
