/**
 * Le CNC écrit « LAGUIONIE Jean-François » : on montre le prénom d'abord,
 * « Jean-François LAGUIONIE » (12/12/2026, Sarah). Le nom reste en capitales,
 * comme au CNC, qui n'y met pas les accents. Les noms déjà dans le bon ordre
 * (TMDB, Réalisatrices Équitables) ne changent pas.
 */
const EN_CAPITALES = /^(?:Ma?c)?[\p{Lu}'’".\-]*\p{Lu}{2}[\p{Lu}'’".\-]*$/u;
/** Un accent perdu a laissé une minuscule dans le nom : « CHeRIF », « SALOMe ». */
const ACCENT_PERDU = /^(?=(?:.*\p{Lu}){3})[\p{Lu}\-]+\p{Ll}[\p{Lu}\-]*$/u;
/** Des initiales en guise de prénom : « JT Mollner ». « NG » est un vrai nom. */
const INITIALES = /^(?!NG$)[BCDFGHJKLMNPQRSTVWXZ]{2}$/;

function unNom(nom: string): string {
  const mots = nom.trim().split(/\s+/);
  let n = 0;
  while (n < mots.length && (EN_CAPITALES.test(mots[n]) || ACCENT_PERDU.test(mots[n]))) n++;
  if (n === 1 && INITIALES.test(mots[0])) return nom.trim();
  // Un nom seul, ou tout en capitales : rien à déplacer.
  if (n === 0 || n === mots.length) return nom.trim();
  return [...mots.slice(n), ...mots.slice(0, n)].join(" ");
}

export function prenomAvantNom(realisateur: string | null | undefined): string | null {
  if (!realisateur) return null;
  return realisateur
    .split(/(\s*[/,;&]\s*)/)
    .map((m, i) => (i % 2 ? m : unNom(m)))
    .join("");
}
