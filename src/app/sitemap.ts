import type { MetadataRoute } from "next";
import { FESTIVALS } from "@/data/festivals";
import { SITE } from "@/lib/adresse-du-site";

/**
 * Le plan du site pour Google (13/12/2026) : seulement les pages ouvertes à
 * tous. Jamais un membre, un projet ni une page qui demande un compte.
 */
const PAGES = [
  "/",
  "/appels-a-projets",
  "/adhesion",
  "/cinevibe",
  "/succes",
  "/masterclass",
  "/notre-histoire",
  "/association",
  "/presse",
  "/tutoriels",
  "/cguv",
];

export default function sitemap(): MetadataRoute.Sitemap {
  return [...PAGES, ...FESTIVALS.map((f) => `/notre-histoire/${f.id}`)].map((page) => ({
    url: `${SITE}${page === "/" ? "" : page}`,
  }));
}
