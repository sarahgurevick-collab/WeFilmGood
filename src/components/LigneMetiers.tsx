import { activites } from "@/lib/lettre-metier";

/**
 * Les métiers d'un membre sous son visage (22/12/2026, Sarah : « marquer une
 * différence entre les métiers "certifiés" et les autres », « le C avec coche
 * verte », « pas trop visible »). Le métier validé par l'équipe vient en
 * premier, dans la couleur du texte, une petite coche verte devant ; les
 * autres compétences suivent dans le gris de la ligne, sans signe.
 */
export function Coche() {
  return (
    <svg
      viewBox="0 0 24 24"
      width="0.95em"
      height="0.95em"
      fill="none"
      stroke="#2e9e5b"
      strokeWidth="3"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      style={{ verticalAlign: "-0.1em", marginRight: "0.25em" }}
    >
      <path d="M4 12.5l5 5L20 6.5" />
    </svg>
  );
}

export default function LigneMetiers({ metiers, certifies }: { metiers: string[]; certifies: string[] }) {
  const surs = certifies.filter((m) => metiers.includes(m));
  const autres = metiers.filter((m) => !surs.includes(m));
  return (
    <>
      {surs.length > 0 && (
        <span style={{ color: "var(--fg)" }}>
          <Coche />
          {surs.map(activites).join(", ")}
        </span>
      )}
      {surs.length > 0 && autres.length > 0 && ", "}
      {autres.map(activites).join(", ")}
    </>
  );
}
