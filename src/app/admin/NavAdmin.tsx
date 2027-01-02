"use client";

import { Fragment } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import styles from "./admin.module.css";

// Les huit premières, les plus utilisées, sont plus grosses et seules sur la première ligne.
const NB_PRINCIPALES = 8;

const PAGES = [
  // L'état des lieux permanent, en premier (25/12, Sarah : « c'est la page à mettre en 1er ») :
  // fréquentation, nouveaux connectés, adresses refusées.
  { href: "/admin/suivi", libelle: "Suivi" },
  // Les questions posées à Mira et ses réponses, en n°2 (25/12, Sarah).
  { href: "/admin/tchat", libelle: "Tchat" },
  { href: "/admin/projets-en-attente", libelle: "Projets en attente" },
  { href: "/admin/fiches-a-valider", libelle: "Fiches à valider" },
  { href: "/admin/fiches", libelle: "Projets" },
  { href: "/admin/videopitchs", libelle: "StoryPitchs" },
  { href: "/admin/membres", libelle: "Membres" },
  { href: "/admin/cinecrush", libelle: "CinéCrush" },
  { href: "/admin/mailing", libelle: "Mailing" },
  { href: "/admin/archives-lecture", libelle: "Archives de lecture" },
  { href: "/admin/statistiques", libelle: "Statistiques" },
  { href: "/admin/femme-homme", libelle: "Femme / homme" },
  { href: "/admin/films-proches", libelle: "Films proches" },
  { href: "/admin/selectionnes-sans-image", libelle: "Sélectionnés sans image" },
  { href: "/admin/projets-sans-image", libelle: "Projets sans image" },
  { href: "/admin/mots-a-corriger", libelle: "Mots à corriger" },
  { href: "/admin/mots-demandes", libelle: "Mots demandés" },
  // Les types de lieux de Film France à proposer dans « Décors & lieux » (02/01/2027, Sarah).
  { href: "/admin/decors-film-france", libelle: "Décors Film France" },
  // Les producteurs exécutifs de l'annuaire Film France, à inviter (02/01/2027, Sarah).
  { href: "/admin/producteurs-film-france", libelle: "Producteurs Film France" },
  { href: "/admin/portraits", libelle: "Portraits" },
  { href: "/admin/bio-sans-photo", libelle: "Bio sans photo" },
  { href: "/admin/logos", libelle: "Logos" },
  { href: "/admin/photos", libelle: "Photos" },
  { href: "/admin/profils-en-double", libelle: "Profils en double" },
  { href: "/admin/sans-pays", libelle: "Profils sans pays" },
  // Les producteurs de WFG 1 jamais validés, classés CinéFan le 08/10 : Sarah tranche (30/12).
  { href: "/admin/producteurs-non-valides", libelle: "Professionnels non validés" },
  // Le suivi de l'email de vœux aux anciens adhérents de la Maison (01/01/2027, Sarah).
  { href: "/admin/voeux-adherents", libelle: "Email de vœux" },
  // Les adresses que la relance des talents d'équipe n'a pas pu joindre (20/12, Sarah).
  { href: "/admin/talents-injoignables", libelle: "Talents injoignables" },
  // Les CinéFans : l'écran des membres déjà filtré, les plus récents en haut (09/12, Sarah).
  { href: "/admin/membres?metier=Cin%C3%A9Fan", libelle: "CinéFans" },
  { href: "/admin/temoignages", libelle: "Témoignages" },
  { href: "/admin/ateliers", libelle: "Ateliers" },
  { href: "/admin/recherches", libelle: "Recherches" },
  { href: "/admin/ouvertures", libelle: "Ouvertures de fiches" },
];

/**
 * La barre des pages d'administration, en tête de chacune : la page en
 * cours est soulignée, pour savoir où l'on est. Les codes lecteurs, qui
 * ne servent que deux ou trois fois par an, sont derrière la clé.
 */
export default function NavAdmin() {
  const chemin = usePathname() ?? "";
  // La relecture d'une fiche (/admin/fiches/…) se fait depuis « Fiches à valider ».
  const actif = (href: string) =>
    href === "/admin/fiches"
      ? chemin === href
      : chemin.startsWith(href) ||
        (href === "/admin/fiches-a-valider" && chemin.startsWith("/admin/fiches/"));

  return (
    <nav className={styles.navAdmin} aria-label="Administration">
      {PAGES.map((p, i) => (
        <Fragment key={p.href}>
          <Link
            href={p.href}
            className={`${actif(p.href) ? styles.navActif : styles.navLien} ${
              i < NB_PRINCIPALES ? styles.navPrincipal : ""
            }`}
            aria-current={actif(p.href) ? "page" : undefined}
          >
            {p.libelle}
          </Link>
          {i === NB_PRINCIPALES - 1 && <span className={styles.navSaut} aria-hidden="true" />}
        </Fragment>
      ))}
      <Link
        href="/admin/codes"
        className={`${styles.navCle} ${actif("/admin/codes") ? styles.navCleActive : ""}`}
        title="Codes lecteurs"
        aria-label="Codes lecteurs"
        aria-current={actif("/admin/codes") ? "page" : undefined}
      >
        <svg
          width="16"
          height="16"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
        >
          <circle cx="7.5" cy="15.5" r="5.5" />
          <path d="m21 2-9.6 9.6" />
          <path d="m15.5 7.5 3 3L22 7l-3-3" />
        </svg>
      </Link>
    </nav>
  );
}
