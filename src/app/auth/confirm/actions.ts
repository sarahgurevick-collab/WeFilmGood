"use server";

import type { EmailOtpType } from "@supabase/supabase-js";
import { redirect } from "next/navigation";
import { cheminSur } from "@/lib/lien-magique";
import { createClient } from "@/lib/supabase/server";

export async function confirmerLien(formData: FormData) {
  const tokenHash = formData.get("token_hash") as string;
  const type = formData.get("type") as EmailOtpType;
  const next = cheminSur(formData.get("next") as string);

  const supabase = await createClient();
  const { error } = await supabase.auth.verifyOtp({ type, token_hash: tokenHash });

  if (error) {
    // Le lien ne sert qu'une fois. Mais si ce même lien vient d'ouvrir
    // une session dans ce navigateur — double clic, retour arrière,
    // second onglet —, la personne est bien connectée : on l'emmène
    // simplement où elle allait, sans lui reprocher un lien « déjà
    // servi ». Une session plus ancienne, elle, ne prouve rien : le lien
    // pouvait viser un autre compte.
    const {
      data: { user },
    } = await supabase.auth.getUser();
    const connexionRecente =
      user?.last_sign_in_at && Date.now() - new Date(user.last_sign_in_at).getTime() < 120_000;
    if (!connexionRecente) {
      redirect(
        // La destination est gardée (25/11) : le nouveau lien mène au même
        // endroit — l'invitation à un projet, par exemple.
        "/connexion?erreur=" +
          encodeURIComponent("Ce lien a déjà servi ou a expiré. Demandes-en un nouveau ci-dessous.") +
          (next !== "/" ? `&next=${encodeURIComponent(next)}` : ""),
      );
    }
  }

  // Une administratrice arrive pour travailler : sa première page est
  // le suivi (25/12, Sarah : « Quand je me connecte, je tombe là-dessus »),
  // pas la vitrine. On ne détourne que le
  // cas par défaut : si elle cliquait sur un lien précis, il l'emporte.
  if (next === "/") {
    const { data: admin } = await supabase.rpc("is_admin");
    if (admin === true) redirect("/admin/suivi");
    // Un membre arrive sur la Carte des étoiles, pas sur la vitrine ni sur
    // son profil : une fois rempli, il n'y revient guère (02/10). Un
    // lecteur est renvoyé de lui-même vers son espace.
    redirect("/galaxies");
  }

  redirect(next);
}
