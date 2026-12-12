"use server";

import { createHash } from "node:crypto";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";

const PAGE = "/admin/lecteurs/factures-payees";

/**
 * Range une ou plusieurs anciennes factures de lecteurs (12/12/2026) : le
 * document d'origine va dans le bucket factures-lecteurs, une ligne par
 * fichier. Le lecteur et le mois saisis valent pour tous les fichiers de
 * l'envoi ; laissés vides, ils se complètent plus tard. Un fichier déjà
 * rangé (même empreinte) est ignoré.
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
    const { error: erreurLigne } = await admin
      .from("anciennes_factures_lecteurs")
      .insert({
        lecteur,
        annee,
        mois,
        fichier: chemin,
        fichier_nom: f.name,
        empreinte,
      });
    if (erreurLigne) {
      console.error("Ancienne facture non rangée :", f.name, erreurLigne.message);
      continue;
    }
    ajoutees += 1;
  }

  revalidatePath(PAGE);
  redirect(`${PAGE}?ajoutees=${ajoutees}&deja=${dejaLa}&recues=${fichiers.length}`);
}
