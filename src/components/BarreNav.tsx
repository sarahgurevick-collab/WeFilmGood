import type { CSSProperties } from "react";
import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import LogoAnime from "./LogoAnime";
import styles from "./BarreNav.module.css";
import { EMPLACEMENT_ENTETE } from "./useEmplacementEntete";
import MenuBarre from "./MenuBarre";
import { avatarsDe } from "@/app/mes-messages/avatars";
import { avoirDisponible, avoirOuvert, SOLEIL_AVOIR_CENTIMES } from "@/lib/avoir-depot";
import EtoileSpark from "@/components/EtoileSpark";
import { lignesARemplir } from "@/app/mes-projets/manques";

/**
 * Barre d'onglets fixée en bas sur téléphone, au pouce. Les producteurs
 * consultent la plateforme en festival et dans les transports : c'est
 * leur contexte principal, pas un cas de repli.
 *
 * Sur grand écran elle passe en haut, en simple rangée de liens.
 */
// Les douze étincelles du point de « Mes projets » : les couleurs du feu
// d'artifice (FeuArtifice), réparties en cercle autour du point.
const COULEURS_ETINCELLES = ["var(--rouge-wfg)", "#ffd166", "#ffffff", "#ff8a5c"];
const ETINCELLES_DU_POINT = Array.from({ length: 12 }, (_, k) => {
  const angle = (k / 12) * Math.PI * 2;
  const rayon = 16 + ((k * 7) % 5) * 2;
  return {
    dx: `${Math.round(Math.cos(angle) * rayon)}px`,
    dy: `${Math.round(Math.sin(angle) * rayon)}px`,
    couleur: COULEURS_ETINCELLES[k % 4],
  };
});

// Sur téléphone (21/12, Sarah : « une seule rangée ») : chaque onglet
// devient une icône au-dessus d'un mot court, pour que tout tienne sans
// glisser. Sur grand écran, rien ne change : le libellé complet seul.
const COURTS: Record<string, string> = {
  pitchotheque: "Galaxies",
  deposer: "Projets",
  favoris: "Favoris",
  messages: "Messages",
  profil: "Profil",
  lectures: "Lectures",
  admin: "Admin",
};
const TRACES: Record<string, string[]> = {
  // Une planète et son anneau.
  pitchotheque: ["M12 12m-5 0a5 5 0 1 0 10 0a5 5 0 1 0 -10 0", "M7.5 15.5c-2.4 1.6 -3.6 3 -3 3.8c1 1.4 6.2 -1 11.6 -5.3c5.4 -4.3 8.5 -8.8 7.5 -10.1c-.6 -.8 -2.4 -.3 -4.6 1"],
  deposer: ["M5 4h4l3 3h7a2 2 0 0 1 2 2v8a2 2 0 0 1 -2 2h-14a2 2 0 0 1 -2 -2v-11a2 2 0 0 1 2 -2"],
  favoris: ["M12 17.75l-6.17 3.24l1.18 -6.87l-5 -4.86l6.9 -1l3.09 -6.26l3.09 6.26l6.9 1l-5 4.86l1.18 6.87z"],
  messages: ["M8 9h8", "M8 13h6", "M18 4a3 3 0 0 1 3 3v8a3 3 0 0 1 -3 3h-5l-5 3v-3h-2a3 3 0 0 1 -3 -3v-8a3 3 0 0 1 3 -3h12z"],
  profil: ["M12 12m-9 0a9 9 0 1 0 18 0a9 9 0 1 0 -18 0", "M12 10m-3 0a3 3 0 1 0 6 0a3 3 0 1 0 -6 0", "M6.17 18.35a6 6 0 0 1 11.66 0"],
  lectures: ["M3 19a9 9 0 0 1 9 0a9 9 0 0 1 9 0", "M3 6a9 9 0 0 1 9 0a9 9 0 0 1 9 0", "M3 6l0 13", "M12 6l0 13", "M21 6l0 13"],
  admin: ["M12 3a12 12 0 0 0 8.5 3a12 12 0 0 1 -8.5 15a12 12 0 0 1 -8.5 -15a12 12 0 0 0 8.5 -3"],
};

export default async function BarreNav({
  actif,
  connecte,
}: {
  actif?: "pitchotheque" | "deposer" | "favoris" | "messages" | "profil" | "lectures" | "admin";
  connecte: boolean;
}) {
  // Le nombre de messages en attente, même pour un membre sans adhésion :
  // il ne peut pas les ouvrir, mais il doit voir qu'ils l'attendent.
  let messagesNonLus = 0;
  // Les projets dont le match vient de changer, pas encore vu (23/11).
  let matchsNouveaux = 0;
  // Les analyses publiées que l'auteur n'a pas encore ouvertes (04/12,
  // Sarah) : comptées avec les matchs dans la pastille de « Mes projets ».
  let analysesALire = 0;
  let ficheACompleter = false;
  // « Film proche » dans le Menu (01/12) : null sans projet, sinon le nombre
  // de projets où un film nouveau est arrivé depuis la dernière visite.
  let filmProche: number | null = null;
  let estAdmin = false;
  let estLecteur = false;
  // Un CinéFan n'a pas accès aux Galaxies (16/12, Sarah ; voir proxy.ts) : pas d'onglet.
  let estCinefan = false;
  // « Mes favoris » (12/11, Sarah) : pour les adhérents, et pour qui a déjà
  // ouvert un projet (il doit pouvoir le retrouver même sans adhésion).
  let aDesFavoris = false;
  // Les soleils qui restent (16/11, Sarah : « mentionner ses crédits restants
  // sur la barre en haut de page ») : le soleil du jour s'il n'est pas
  // dépensé, plus ceux du Pack Soleils. null : rien à montrer.
  let soleils: { jour: boolean; pack: number } | null = null;
  // Un avoir du dépôt attend d'être pris en soleil : le bouton soleil bat (11/12, Sarah).
  let avoirEnAttente = false;
  // « Bienvenue Prénom » à côté du logo (02/12, Sarah, comme sur WFG 1).
  let prenom: string | null = null;
  // Son portrait, sur le bouton qui réunit son profil et le Menu (02/12).
  let portrait: { photo: string | null; lettre: string } | null = null;
  if (connecte) {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    const [{ data }, { data: admin }, { data: roleLecteur }, { data: adherent }, { count: ouverts }] = await Promise.all([
      supabase.rpc("compter_messages_non_lus"),
      supabase.rpc("is_admin"),
      supabase
        .from("profile_roles")
        .select("role_slug")
        .eq("profile_id", user?.id ?? "")
        .eq("role_slug", "lecteur")
        .maybeSingle(),
      supabase.rpc("a_une_adhesion_active", { p_profile_id: user?.id ?? "00000000-0000-0000-0000-000000000000" }),
      supabase
        .from("gravity_ouvertures")
        .select("project_id", { count: "exact", head: true })
        .eq("profile_id", user?.id ?? "00000000-0000-0000-0000-000000000000"),
    ]);
    // L'onglet « Mes favoris » seulement quand il a quelque chose à montrer (11/12, Sarah :
    // « ne sert à rien si je n'ai pas utilisé de soleil ») : un projet ou un talent ouvert,
    // ou un projet mis de côté. Le récapitulatif des soleils a sa page, derrière le bouton soleil.
    const [{ count: deCote }, { count: talentsOuverts }] = await Promise.all([
      supabase.from("favoris").select("project_id", { count: "exact", head: true }).eq("profile_id", user?.id ?? "00000000-0000-0000-0000-000000000000"),
      supabase.from("soleil_profils").select("membre_id", { count: "exact", head: true }).eq("profile_id", user?.id ?? "00000000-0000-0000-0000-000000000000"),
    ]);
    aDesFavoris = (ouverts ?? 0) + (deCote ?? 0) + (talentsOuverts ?? 0) > 0;
    if (user && adherent === true && avoirOuvert(admin === true)) {
      const avoir = await avoirDisponible(supabase, user.id);
      avoirEnAttente = !!avoir && avoir.amount_cents >= SOLEIL_AVOIR_CENTIMES;
    }
    const [{ data: jour }, { data: pack }] = await Promise.all([
      adherent === true ? supabase.rpc("gravity_du_jour_disponible") : Promise.resolve({ data: false }),
      supabase.rpc("soleils_pack_restants"),
    ]);
    const restePack = typeof pack === "number" ? pack : 0;
    if (adherent === true || restePack > 0) soleils = { jour: jour === true, pack: restePack };
    messagesNonLus = typeof data === "number" ? data : 0;
    const { data: matchs } = await supabase.rpc("mes_matchs_nouveaux");
    matchsNouveaux = typeof matchs === "number" ? matchs : 0;
    const { data: analyses } = await supabase.rpc("mes_analyses_a_lire");
    analysesALire = Array.isArray(analyses) ? analyses.length : 0;
    // Une fiche créée sur WFG 2 à laquelle il manque une ligne (04/12, Sarah :
    // « le bouton rouge avec le feu d'artifice sur Mes projets… l'auteur sera
    // intrigué et ira voir »). Les fiches reprises de WFG 1 ne l'allument pas
    // (presque toutes incomplètes : le point ne voudrait plus rien dire), ni
    // le StoryPitch, réservé aux adhérents. Trois fiches récentes au plus.
    if (user && matchsNouveaux + analysesALire === 0) {
      const { data: recentes } = await supabase
        .from("projects")
        .select("id")
        .eq("owner_id", user.id)
        .is("legacy_id", null)
        .order("created_at", { ascending: false })
        .limit(3)
        .returns<{ id: string }[]>();
      for (const r of recentes ?? []) {
        const manques = await lignesARemplir(supabase, r.id);
        if (manques.some((m) => m !== "Le StoryPitch")) {
          ficheACompleter = true;
          break;
        }
      }
    }
    // Les fiches reprises de WFG 1 allument le point pour leurs mots-clés
    // seulement (05/12, Sarah : « Oui, allume le point rouge pour les
    // anciennes fiches ») : même règle que la coche de la ligne — trois mots
    // dans chacun des trois thèmes, fiction ou documentaire, une technique.
    if (user && !ficheACompleter && matchsNouveaux + analysesALire === 0) {
      const { data: anciennes } = await supabase
        .from("projects")
        .select("id, postures, techniques")
        .eq("owner_id", user.id)
        .not("legacy_id", "is", null)
        .returns<{ id: string; postures: string[] | null; techniques: string[] | null }[]>();
      if (anciennes?.length) {
        const { data: mots } = await supabase
          .from("project_keywords")
          .select("project_id, theme_auteur")
          .in("project_id", anciennes.map((a) => a.id))
          .eq("source", "demande_auteur")
          .returns<{ project_id: string; theme_auteur: string | null }[]>();
        ficheACompleter = anciennes.some(
          (a) =>
            !(
              ["styles", "sujets", "univers"].every(
                (t) => (mots ?? []).filter((m) => m.project_id === a.id && (m.theme_auteur ?? "sujets") === t).length >= 3,
              ) &&
              (a.postures ?? []).length > 0 &&
              (a.techniques ?? []).length > 0
            ),
        );
      }
    }
    const { data: films } = await supabase.rpc("mes_films_proches_nouveaux");
    filmProche = typeof films === "number" ? films : null;
    estAdmin = admin === true;
    const { data: moi } = await supabase
      .from("profiles")
      .select("first_name, full_name, category")
      .eq("id", user?.id ?? "00000000-0000-0000-0000-000000000000")
      .maybeSingle<{ first_name: string | null; full_name: string | null; category: string | null }>();
    estCinefan = moi?.category === "cinephile" && !estAdmin;
    if (user) {
      const avatar = (await avatarsDe(supabase, [user.id])).get(user.id);
      portrait = { photo: avatar?.src ?? null, lettre: avatar?.lettre || "?" };
    }
    prenom = moi?.first_name?.trim() || moi?.full_name?.trim().split(/\s+/)[0] || null;
    // Sans métier choisi, l'initiale du prénom plutôt qu'un point d'interrogation.
    if (portrait && portrait.lettre === "?" && prenom) portrait.lettre = prenom.charAt(0).toUpperCase();
    // Un lecteur n'a pas accès à la plateforme : sa barre n'a que ses deux pages.
    estLecteur = !!roleLecteur && !estAdmin;
  }
  const onglets = estLecteur
    ? ([
        { cle: "lectures", href: "/lecteur", label: "Mes lectures" },
        { cle: "profil", href: "/lecteur/profil", label: "Mon profil" },
      ] as const)
    : [
    ...(estCinefan ? [] : [{ cle: "pitchotheque", href: "/galaxies", label: "Galaxies" }] as const),
    // La liste de ses fiches (ou la création s'il n'en a aucune). Un
    // visiteur non connecté n'a rien à y faire : pas d'onglet (26/09).
    ...(connecte ? [{ cle: "deposer", href: "/mes-projets", label: "Mes projets" }] as const : []),
    ...(aDesFavoris ? [{ cle: "favoris", href: "/favoris", label: "Mes favoris" }] as const : []),
    ...(connecte ? [{ cle: "messages", href: "/mes-messages", label: "Mes messages" }] as const : []),
    // Connecté, « Mon profil » n'est plus un onglet (02/12, Sarah) : il est
    // en tête du bouton au portrait, au bout de la barre.
    ...(connecte ? [] : [{ cle: "profil", href: "/connexion", label: "Connexion" }] as const),
    // L'administration, pour qui en a le droit (26/09) : jusqu'ici, seul
    // le lien de la page Menu y menait.
    ...(estAdmin ? [{ cle: "admin", href: "/admin", label: "Administration" }] as const : []),
  ] as const;

  return (
    <nav className={styles.barre} aria-label="Navigation principale">
      <Link href="/" className={styles.marque} aria-label="Accueil">
        {/* Connecté : le logo ne change plus de couleur (02/12, Sarah : « ça
            finira par donner mal à la tête »), il reste rouge, et la mention
            (« for Planet »…) laisse la place à « Bienvenue Prénom » en petit.
            Retour : étiquette barre-avant-bienvenue-logo-fixe. */}
        {connecte ? (
          <>
            <span className={styles.logoFixe} role="img" aria-label="WeFilmGood" />
            {prenom && (
              <span className={styles.bienvenue}>
                Bienvenue <strong>{prenom}</strong>
              </span>
            )}
          </>
        ) : (
          <LogoAnime hauteur={34} />
        )}
      </Link>

      <div className={styles.onglets}>
        {onglets.map((o) => (
          <Link
            key={o.cle}
            href={o.href}
            className={[
              actif === o.cle ? styles.ongletActif : styles.onglet,
              o.cle === "messages" && messagesNonLus > 0 ? styles.clignote : "",
            ]
              .filter(Boolean)
              .join(" ")}
          >
            {/* « Galaxies », « Mes projets », « Mes messages », « Mon profil »
                (02/10). Le logo complet suit « Galaxies » et change de
                couleur avec celui du haut (01/10). */}
            <svg className={styles.icone} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              {TRACES[o.cle].map((d) => (
                <path key={d} d={d} />
              ))}
            </svg>
            <span className={styles.libelleLong}>{o.label}</span>
            <span className={styles.libelleCourt} aria-hidden="true">
              {o.href === "/connexion" ? o.label : COURTS[o.cle]}
            </span>
            {o.cle === "pitchotheque" && (
              <>
                {" "}
                <span className={styles.logoOnglet} role="img" aria-label="WeFilmGood" />
              </>
            )}
            {o.cle === "deposer" && (matchsNouveaux + analysesALire > 0 || ficheACompleter) && (
              // Un simple point de couleur, sans chiffre (04/12, Sarah : « il
              // se passe quelque chose, aller voir ici »).
              <span className={styles.point}>
                {/* La gerbe du feu d'artifice du site, en miniature (04/12,
                    Sarah) : quatre fois à l'arrivée, puis le point reste fixe. */}
                {ETINCELLES_DU_POINT.map((e, i) => (
                  <i
                    key={i}
                    aria-hidden="true"
                    style={{ "--dx": e.dx, "--dy": e.dy, background: e.couleur } as CSSProperties}
                  />
                ))}
                <span className={styles.lecteurEcran}>
                  {ficheACompleter && " il manque des éléments à ta fiche"}
                  {analysesALire > 0 && ` analyse${analysesALire > 1 ? "s" : ""} à lire`}
                  {matchsNouveaux > 0 &&
                    ` nouveau${matchsNouveaux > 1 ? "x" : ""} match${matchsNouveaux > 1 ? "s" : ""}`}
                </span>
              </span>
            )}
            {o.cle === "messages" && messagesNonLus > 0 && (
              <span className={styles.pastille}>
                {messagesNonLus}
                <span className={styles.lecteurEcran}>
                  {" "}
                  message{messagesNonLus > 1 ? "s" : ""} non lu
                  {messagesNonLus > 1 ? "s" : ""}
                </span>
              </span>
            )}
          </Link>
        ))}
        {/* Le Menu, au bout des onglets (24/11). Un lecteur n'a que ses deux pages. */}
        {!estLecteur && <MenuBarre filmProche={filmProche} membre={connecte ? portrait : null} profilActif={actif === "profil"} adherent={soleils !== null} />}
      </div>

      {soleils && !estLecteur && (
        <Link
          href="/soleils"
          className={styles.soleils}
          title={`${soleils.jour ? "Soleil du jour disponible" : "Soleil du jour utilisé"} · Pack : ${soleils.pack} soleil${soleils.pack > 1 ? "s" : ""}`}
        >
          {/* Le même soleil que sur la page « Mes soleils », le nombre sur son disque (11/12, Sarah :
              « On pourrait mettre le soleil ici aussi, ce serait plus logique »). Il ne tourne pas
              (« faire briller le soleil sans qu'il se déplace ») : il brille au rythme de la page (« le minimum,
              c'est ce que tu as utilisé pour la page » : plus lent, on ne voyait rien), plus vite tant
              qu'un avoir attend d'être cagnotté. */}
          <EtoileSpark nombre={(soleils.jour ? 1 : 0) + soleils.pack} taille={54} soleil brille fort vif={avoirEnAttente} />
        </Link>
      )}


      {/* Mira et la traduction, au bout de la barre (sur ordinateur) pour les
          membres connectés : ils viennent s'y ranger (Assistant.tsx,
          Traduction.tsx). Sur téléphone la barre est en bas : ils restent
          en bas à droite. */}
      {connecte && <div {...{ [EMPLACEMENT_ENTETE]: "" }} className={styles.outils} />}
    </nav>
  );
}
