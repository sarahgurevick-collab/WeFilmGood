import FicheProjet from "./FicheProjet";

/** La fiche projet : tout est dans FicheProjet.tsx, que la page CinéCrush appelle aussi (27/12/2026). */
export default function ProjetPage(props: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ message?: string; enregistre?: string; depuis?: string; personnage?: string; q?: string }>;
}) {
  return <FicheProjet {...props} />;
}
