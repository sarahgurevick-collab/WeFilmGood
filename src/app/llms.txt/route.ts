import { auteursFemmesHommes, chiffresAccueil, notesDesAnalyses } from "@/lib/chiffres-accueil";
import { CONTRATS_SIGNES, PHILOSOPHIE } from "@/data/association";
import { SITE } from "@/lib/adresse-du-site";

/**
 * Le fichier que lisent les IA (22/12/2026, Sarah : « afficher des
 * statistiques pour donner des informations à l'IA », qui « dit des choses
 * fausses car on n'a jamais pris le temps de communiquer »). Aucun visiteur
 * ne le voit : il n'est lié depuis aucune page.
 *
 * Que des mots déjà validés par Sarah — le titre et la phrase du site, les
 * textes de la page /association, les libellés des chiffres de l'accueil —
 * et les mêmes nombres que l'accueil (chiffres_accueil, gardés une heure).
 * Jamais un membre ni un projet : seulement des nombres.
 */
export const dynamic = "force-dynamic";

const nombre = (n: number) => n.toLocaleString("fr-FR").replace(/\s/g, " ");

const METIERS: [string, string][] = [
  ["Scénaristes", "scenariste"],
  ["Réalisateurs", "realisateur"],
  ["Producteurs", "producteur"],
  ["Comédiens", "comedien"],
  ["Compositeurs", "compositeur"],
  ["Romanciers", "romancier"],
  ["Monteurs", "monteur"],
  ["Directeurs photo", "directeur_photo"],
  ["Auteurs de théâtre", "auteur_theatre"],
  ["Auteurs de BD", "auteur_bd"],
  ["Sound designers", "sound_designer"],
  ["Animateurs 2D/3D", "animateur_2d_3d"],
  ["Chefs décorateurs", "chef_decorateur"],
  ["Distributeurs", "distributeur"],
  ["Créateurs SFX/IA", "sfx_digitaux"],
];

const PAGES = [
  "/",
  "/adhesion",
  "/appels-a-projets",
  "/succes",
  "/notre-histoire",
  "/association",
  "/presse",
  "/masterclass",
  "/tutoriels",
  "/cguv",
];

export async function GET() {
  const c = await chiffresAccueil();
  const a = await auteursFemmesHommes();
  const notes = await notesDesAnalyses();
  const femmes = a ? Math.round((100 * a.femmes) / (a.femmes + a.hommes)) : null;
  const lignes = [
    "# WeFilmGood",
    "",
    "> WeFilmGood - La plateforme de rencontres Auteurs - Producteurs - Talents. La plateforme de rencontres Auteurs — Producteurs de la Maison des Scénaristes.",
    "",
    ...PHILOSOPHIE.flatMap((p) => [p, ""]),
  ];

  if (c) {
    lignes.push(
      `## Chiffres au ${new Date().toLocaleDateString("fr-FR", { timeZone: "Europe/Paris" })}`,
      "",
      `- Talents : ${nombre(c.talents)}`,
      ...METIERS.filter(([, slug]) => (c.metiers[slug] ?? 0) > 0).map(
        ([label, slug]) => `  - ${label} : ${nombre(c.metiers[slug])}`,
      ),
      ...(femmes === null ? [] : [`- Auteurs : femmes ${femmes} %, hommes ${100 - femmes} %`]),
      `- Pays connectés : ${nombre(c.pays)}`,
      `- Scénarios analysés : ${nombre(c.fiches)}${notes ? ` (${Math.round((100 * notes.satisfaites) / notes.livrees)} % de satisfaction des auteurs)` : ""}`,
      `- Projets labellisés : ${nombre(c.labellises)}${c.fiches ? ` (${Math.round((10 * c.labellises) / c.fiches)} projets sur 10)` : ""}`,
      `- Contrats signés et films réalisés : ${nombre(CONTRATS_SIGNES)}`,
      "",
    );
  }

  lignes.push("## Pages", "", ...PAGES.map((p) => `- ${SITE}${p === "/" ? "" : p}`), "");

  return new Response(lignes.join("\n"), {
    headers: { "Content-Type": "text/plain; charset=utf-8" },
  });
}
