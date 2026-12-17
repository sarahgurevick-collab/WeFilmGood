"use server";

import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { creerIntention, modeHelloAsso, testeurPaiement } from "@/lib/helloasso";
import { prixLectureCentimes } from "@/lib/lecture-paiement";
import { cguvCochees, noterAcceptationCguv } from "@/lib/acceptation-cguv";
import { avoirDisponible, avoirOuvert } from "@/lib/avoir-depot";
import { createAdminClient } from "@/lib/supabase/admin";
import { chargerProjetAModifier } from "../../blocs";
import { IMAGES, deposerImage, deposerScenario, recadrerEn16x9, retirerImages } from "../fichiers";
import { HOTE } from "@/lib/adresse-du-site";

/**
 * Bloc 2 — enregistre l'image de présentation (une seule : la nouvelle
 * remplace l'ancienne), ajoute des photos au Moodboard, et dépose le
 * scénario en PDF.
 */
export async function enregistrerDocuments(formData: FormData) {
  const id = formData.get("project_id") as string;
  const { supabase, projet } = await chargerProjetAModifier(id, "documents");

  // Le scénario déposé depuis sa ligne de « Mes projets » (04/12) : on y
  // revient, la ligne ouverte, au lieu de la page du bloc.
  const retour = formData.get("retour") === "mes-projets" ? `/mes-projets?projet=${id}&ligne=scenario` : null;
  const echec: (message: string) => never = (message) =>
    redirect(
      retour
        ? `${retour}&erreur=${encodeURIComponent(message)}`
        : `/projet/${id}/documents?erreur=${encodeURIComponent(message)}`,
    );

  const vignette = formData.get("vignette") as File | null;
  const moodboard = (formData.getAll("moodboard") as (File | string)[]).filter(
    (f): f is File => f instanceof File && f.size > 0,
  );

  if (vignette && vignette.size > 0 && !IMAGES.includes(vignette.type)) {
    echec("L'image de présentation doit être un JPG, un PNG, un WebP ou un AVIF.");
  }
  if (moodboard.some((f) => !IMAGES.includes(f.type))) {
    echec("Le Moodboard n'accepte que des photos JPG, PNG, WebP ou AVIF.");
  }
  const scenario = formData.get("scenario") as File | null;
  if (scenario && scenario.size > 0 && scenario.type !== "application/pdf") {
    echec("Le document doit être au format PDF.");
  }

  // Plus de limite au nombre de photos du Moodboard (14/10, Sarah) : autant
  // qu'on veut, le cadre défile.

  // L'image de présentation (03/10) : l'image complète est gardée (kind
  // « vignette_origine »), la vignette affichée partout est une copie 16/9
  // recadrée sur la partie choisie. Sans nouveau fichier, on peut seulement
  // avoir déplacé l'image : on recadre alors l'origine (ou la vignette
  // actuelle, qui devient l'origine).
  const nombre = (v: FormDataEntryValue | null) => (v === null || v === "" ? 50 : Number(v));
  const aDeplace = formData.get("vignette_x") !== null || formData.get("vignette_y") !== null;
  const posX = nombre(formData.get("vignette_x"));
  const posY = nombre(formData.get("vignette_y"));
  const nouvelle = !!vignette && vignette.size > 0;

  if (nouvelle || aDeplace) {
    const { data: anciennes } = await supabase
      .from("project_files")
      .select("id, kind, storage_path")
      .eq("project_id", id)
      .in("kind", ["vignette", "vignette_origine"])
      .returns<{ id: string; kind: string; storage_path: string }[]>();
    const vignetteActuelle = (anciennes ?? []).find((a) => a.kind === "vignette");
    const origineActuelle = (anciennes ?? []).find((a) => a.kind === "vignette_origine");

    let cheminOrigine: string | null;
    if (nouvelle) {
      cheminOrigine = await deposerImage(supabase, projet.owner_id, id, vignette, "vignette");
      if (!cheminOrigine) {
        echec("L'image de présentation n'a pas pu être enregistrée. Réessaie, ou écris-nous.");
      }
    } else {
      cheminOrigine = origineActuelle?.storage_path ?? vignetteActuelle?.storage_path ?? null;
    }

    if (cheminOrigine) {
      const copie = await recadrerEn16x9(supabase, projet.owner_id, id, cheminOrigine, posX, posY);
      if (!copie) {
        echec("L'image de présentation n'a pas pu être recadrée. Réessaie, ou écris-nous.");
      }
      await supabase.from("project_files").insert([
        { project_id: id, storage_path: copie, kind: "vignette", original_name: vignette?.name || "vignette" },
        ...(nouvelle || !origineActuelle
          ? [{ project_id: id, storage_path: cheminOrigine, kind: "vignette_origine", original_name: vignette?.name || null }]
          : []),
      ]);
      // On retire les anciennes lignes, et les fichiers qui ne servent plus.
      const aGarder = new Set([cheminOrigine]);
      const aRetirer = (anciennes ?? []).filter((a) => !(a.kind === "vignette_origine" && !nouvelle) && !aGarder.has(a.storage_path));
      const anciennesLignes = (anciennes ?? []).filter((a) => !(a.kind === "vignette_origine" && !nouvelle));
      if (anciennesLignes.length) {
        await supabase.from("project_files").delete().in("id", anciennesLignes.map((a) => a.id));
      }
      await retirerImages(supabase, aRetirer.map((a) => a.storage_path));
    }
  }

  for (const image of moodboard) {
    const chemin = await deposerImage(supabase, projet.owner_id, id, image, "moodboard");
    if (!chemin) {
      echec("Une photo du Moodboard n'a pas pu être enregistrée. Réessaie, ou écris-nous.");
    }
    await supabase.from("project_files").insert({
      project_id: id,
      storage_path: chemin,
      kind: "moodboard",
      original_name: image.name,
    });
  }

  if (scenario && scenario.size > 0) {
    // Pendant la lecture (un lecteur a le projet), le scénario ne se
    // remplace pas (11/11, Sarah ; 23/11 : avant le lecteur, si). L'écran ne
    // montre plus le champ ; la base refuse de toute façon (0255, 0319).
    // L'administration non plus (23/11, Sarah).
    const { data: enLecture } = await supabase.rpc("scenario_en_lecture", { p_project_id: id });
    if (enLecture === true) redirect(retour ?? `/projet/${id}/documents`);
    const depose = await deposerScenario(supabase, projet.owner_id, id, scenario);
    if (!depose) echec("Le scénario n'a pas pu être enregistré. Réessaie, ou écris-nous.");
  }

  revalidatePath(`/projet/${id}`);
  // Le bouton « Envoyer » du formulaire (20/11) : tout est enregistré, puis
  // on passe au paiement.
  if (formData.get("envoyer") === "1") return envoyerALaLecture(formData);
  redirect(retour ? `${retour}&enregistre=1` : `/projet/${id}/documents?enregistre=1`);
}

/** Retire une photo du Moodboard (ou la vignette). Jamais le scénario. */
export async function retirerImage(formData: FormData) {
  const id = formData.get("project_id") as string;
  const fileId = formData.get("file_id") as string;
  const { supabase } = await chargerProjetAModifier(id, "documents");

  const { data: fichier } = await supabase
    .from("project_files")
    .select("id, kind, storage_path")
    .eq("id", fileId)
    .eq("project_id", id)
    .maybeSingle<{ id: string; kind: string; storage_path: string }>();

  if (fichier && fichier.kind !== "scenario") {
    await supabase.from("project_files").delete().eq("id", fichier.id);
    await retirerImages(supabase, [fichier.storage_path]);
  }

  revalidatePath(`/projet/${id}`);
  redirect(`/projet/${id}/documents`);
}

/**
 * « Envoyer » (09/11/2026, Sarah : « Ce bouton envoie à la page de paiement
 * des 50 € que l'on soit adhérent ou pas » ; 60 €, 50 € adhérent depuis le
 * 11/11) : crée la demande de lecture en attente, demande à HelloAsso une
 * page de paiement et y envoie
 * l'auteur. Le projet n'entre dans la file des lecteurs qu'une fois le
 * paiement relu chez HelloAsso.
 *
 * En mode test (compte HelloAsso de test), seule l'administration peut
 * payer, comme pour l'adhésion.
 */
export async function envoyerALaLecture(formData: FormData) {
  const id = formData.get("project_id") as string;
  const { supabase, user, projet, estAdmin } = await chargerProjetAModifier(id, "documents");
  const page = `/projet/${id}/documents`;

  if (modeHelloAsso() === "sandbox" && !estAdmin && !testeurPaiement(user?.id)) redirect(`${page}?paiement=bientot`);

  const admin = createAdminClient();
  if (!admin) redirect(`${page}?paiement=erreur`);

  // Sans scénario, rien à lire ; et une lecture déjà payée ne se paie pas deux fois.
  const [{ count: scenarios }, { count: images }, { data: enCours }, { data: etatBrut }, { data: profil }] = await Promise.all([
    supabase
      .from("project_files")
      .select("id", { count: "exact", head: true })
      .eq("project_id", id)
      .eq("kind", "scenario"),
    // Sans image, pas de lecture (16/11, Sarah) : un projet sélectionné ou lu
    // doit avoir sa vignette.
    supabase
      .from("project_files")
      .select("id", { count: "exact", head: true })
      .eq("project_id", id)
      .eq("kind", "vignette"),
    // Une lecture payée dont l'analyse n'est pas encore rendue : on ne paie
    // pas deux fois. Une fois l'analyse rendue, la « nouvelle analyse »
    // (version retravaillée, même fiche) peut se payer.
    supabase.rpc("lecture_demande_en_cours", { p_project_id: id }),
    supabase.rpc("etat_de_lecture", { p_project_id: id }),
    admin.from("profiles").select("first_name, last_name").eq("id", user.id).maybeSingle(),
  ]);
  if (!scenarios) redirect(`${page}?paiement=sans-scenario`);
  // Une nouvelle lecture demande un nouveau scénario (23/11, Sarah) : on ne
  // paie pas pour faire relire la version déjà lue (0322).
  const { data: scenarioDejaLu } = await supabase.rpc("scenario_deja_parti_en_lecture", { p_project_id: id });
  if (scenarioDejaLu === true) redirect(`${page}?paiement=sans-scenario`);
  if (!images) redirect(`${page}?paiement=sans-image`);
  if (enCours) redirect(page);
  // Une lecture déjà commencée (attribuée, en relecture) ne se repaie pas ;
  // seule une analyse disponible ouvre la nouvelle analyse.
  const etat = ((etatBrut ?? []) as { etat: string }[])[0]?.etat;
  if (etat && etat !== "disponible") redirect(page);

  // Une lecture en réserve (03/12, Sarah) : le porteur a déjà payé sur
  // WFG 1 sans avoir pu déposer. Son projet part à la lecture sans passer
  // par HelloAsso (migration 0361). La réserve est prise d'abord, et une
  // seule fois : deux clics en même temps ne font pas deux envois.
  const { data: libre } = await admin
    .from("lectures_en_reserve")
    .select("id, reference")
    .eq("profile_id", projet.owner_id)
    .is("utilisee_le", null)
    .order("cree_le", { ascending: true })
    .limit(1)
    .maybeSingle();
  if (libre) {
    const maintenant = new Date().toISOString();
    const { data: prise } = await admin
      .from("lectures_en_reserve")
      .update({ utilisee_le: maintenant })
      .eq("id", libre.id)
      .is("utilisee_le", null)
      .select("id")
      .maybeSingle();
    if (prise) {
      const { data: offerte, error: refus } = await admin
        .from("lecture_demandes")
        .insert({
          project_id: id,
          profile_id: projet.owner_id,
          status: "payee",
          amount_cents: 0,
          payment_provider: "reserve",
          payment_reference: libre.reference,
          paid_at: maintenant,
        })
        .select("id")
        .single();
      if (refus || !offerte) {
        // L'envoi n'a pas pu se faire : la lecture retourne en réserve.
        await admin.from("lectures_en_reserve").update({ utilisee_le: null }).eq("id", libre.id);
        redirect(`${page}?paiement=erreur`);
      }
      await admin
        .from("lectures_en_reserve")
        .update({ lecture_demande_id: offerte.id })
        .eq("id", libre.id);
      revalidatePath(page);
      redirect(`${page}/retour?demande=${offerte.id}`);
    }
  }

  // La case des CGUV (11/12) : sans elle, pas de paiement. Une lecture en
  // réserve (déjà payée sur WFG 1) n'en a pas besoin.
  if (!cguvCochees(formData)) redirect(page);

  // 60 €, ou 50 € si le porteur du projet est adhérent (11/11, Sarah).
  const { data: adherent } = await supabase.rpc("a_une_adhesion_active", {
    p_profile_id: projet.owner_id,
  });
  // L'avoir du dépôt précédent (09/12, Sarah) : 7 € de moins pour un
  // adhérent qui en a un. Il n'est consommé qu'une fois ce dépôt payé (0388).
  const avoir =
    adherent === true && avoirOuvert(estAdmin === true) ? await avoirDisponible(admin, projet.owner_id) : null;
  const montant = prixLectureCentimes(adherent === true) - (avoir?.amount_cents ?? 0);

  const { data: demande, error } = await admin
    .from("lecture_demandes")
    .insert({
      project_id: id,
      profile_id: projet.owner_id,
      status: "en_attente_paiement",
      amount_cents: montant,
      payment_provider: "helloasso",
      avoir_id: avoir?.id ?? null,
    })
    .select("id")
    .single();
  if (error || !demande) redirect(`${page}?paiement=erreur`);
  await noterAcceptationCguv(admin, user?.id ?? projet.owner_id, "lecture", demande.id);

  const h = await headers();
  const origine = `https://${h.get("host") ?? HOTE}`;
  const retour = `${origine}${page}/retour?demande=${demande.id}`;

  let pageDePaiement: string;
  try {
    const intention = await creerIntention({
      montantCentimes: montant,
      libelle: `Lecture et analyse — ${projet.title}`,
      retour,
      erreur: `${retour}&erreur=1`,
      annulation: `${origine}${page}`,
      payeur: { email: user.email!, prenom: profil?.first_name, nom: profil?.last_name },
      metadata: { lecture: demande.id, projet: id, profil: user.id },
    });
    await admin
      .from("lecture_demandes")
      .update({ payment_reference: String(intention.id) })
      .eq("id", demande.id);
    pageDePaiement = intention.redirectUrl;
  } catch (e) {
    console.error("HelloAsso : paiement de la lecture", e);
    await admin.from("lecture_demandes").update({ status: "annulee" }).eq("id", demande.id);
    redirect(`${page}?paiement=erreur`);
  }
  redirect(pageDePaiement);
}

/**
 * « Prendre 1 soleil » (09-10/12, Sarah) : l'adhérent échange 3,50 € de son
 * avoir de dépôt contre 1 soleil, ajouté à ceux de son pack. La base vérifie tout
 * (adhésion, avoir encore valable, une seule fois).
 */
export async function prendreSoleilsAvecAvoir(formData: FormData) {
  const id = formData.get("project_id") as string;
  const retour = formData.get("retour") === "retour" ? (formData.get("demande") as string | null) : null;
  // Depuis la ligne « Scénario » de Mes projets (10/12) : on y revient.
  const mesProjets = formData.get("retour") === "mes-projets";
  const page = `/projet/${id}/documents`;
  const { supabase, user, estAdmin } = await chargerProjetAModifier(id, "documents");
  if (!user || !avoirOuvert(estAdmin === true)) redirect(page);
  const { data: pris } = await supabase.rpc("echanger_avoir_contre_soleils");
  revalidatePath(page);
  const suite = pris === true ? "avoir=soleils" : "avoir=non";
  if (mesProjets) {
    revalidatePath("/mes-projets");
    redirect(`/mes-projets?projet=${id}&ligne=scenario&${suite}`);
  }
  redirect(retour ? `${page}/retour?demande=${retour}&${suite}` : `${page}?${suite}`);
}

/** Admin : ouvre (ou referme) le dépôt de StoryPitch à un projet, sans lecture payée ni adhésion. */
export async function basculerAutorisationStoryPitch(formData: FormData) {
  const id = formData.get("project_id") as string;
  const { supabase } = await chargerProjetAModifier(id, "documents");
  const { data: estAdmin } = await supabase.rpc("is_admin");
  if (estAdmin !== true) redirect(`/projet/${id}/documents`);
  if (formData.get("autoriser") === "oui") {
    await supabase.from("storypitch_autorises").upsert({ project_id: id });
  } else {
    await supabase.from("storypitch_autorises").delete().eq("project_id", id);
  }
  revalidatePath(`/projet/${id}/documents`);
  redirect(formData.get("retour") === "mes-projets" ? `/mes-projets?projet=${id}&ligne=storypitch` : `/projet/${id}/documents`);
}

/**
 * Une photo du Moodboard, envoyée seule (22/11) : la zone de dépôt envoie les
 * photos une par une, sans limite de nombre ni de poids total, et chacune
 * apparaît dès qu'elle est enregistrée.
 */
export async function ajouterPhotoMoodboard(formData: FormData): Promise<{ ok: boolean }> {
  const id = formData.get("project_id") as string;
  const image = formData.get("photo") as File | null;
  const { supabase, projet } = await chargerProjetAModifier(id, "documents");
  if (!image || image.size === 0 || !IMAGES.includes(image.type)) return { ok: false };
  const chemin = await deposerImage(supabase, projet.owner_id, id, image, "moodboard");
  if (!chemin) return { ok: false };
  const { error } = await supabase.from("project_files").insert({
    project_id: id,
    storage_path: chemin,
    kind: "moodboard",
    original_name: image.name,
  });
  return { ok: !error };
}

export type FilmTrouve = { film_id: number; titre: string; annee: number | null; realisateur: string | null };

/** Cherche un film de la base par son titre (23/11) : huit propositions au plus. */
export async function chercherFilm(projectId: string, saisie: string): Promise<FilmTrouve[]> {
  const { supabase } = await chargerProjetAModifier(projectId, "documents");
  const { data } = await supabase.rpc("chercher_film_par_titre", { p_titre: saisie.slice(0, 100) });
  return (data ?? []) as FilmTrouve[];
}

/**
 * Un film ou une série proche du projet, cité par l'auteur (23/11, Sarah) :
 * choisi dans la base (film_id) ou, s'il n'y est pas, gardé tel qu'écrit.
 * Enregistré aussitôt, comme les photos du Moodboard.
 */
export async function ajouterFilmProche(projectId: string, titre: string, filmId: number | null): Promise<{ ok: boolean }> {
  const { supabase } = await chargerProjetAModifier(projectId, "documents");
  const propre = titre.replace(/\s+/g, " ").trim().slice(0, 200);
  if (!propre) return { ok: false };
  const { error } = await supabase.from("projet_films_proches").insert({
    project_id: projectId,
    titre: propre,
    film_id: Number.isInteger(filmId) ? filmId : null,
  });
  revalidatePath(`/projet/${projectId}/documents`);
  // 23505 : déjà cité, rien à faire.
  return { ok: !error || error.code === "23505" };
}

export async function retirerFilmProche(projectId: string, id: string): Promise<void> {
  const { supabase } = await chargerProjetAModifier(projectId, "documents");
  await supabase.from("projet_films_proches").delete().eq("id", id).eq("project_id", projectId);
  revalidatePath(`/projet/${projectId}/documents`);
}
