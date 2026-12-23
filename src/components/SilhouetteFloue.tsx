/**
 * Une silhouette de talent, floue : le match CinéVibe qu'on ne connaît pas
 * encore (23/12/2026, Sarah : « Oui, code-la », « avec la petite icone
 * floue »). Ce n'est jamais une vraie personne : tant qu'il n'y a pas douze
 * réponses, aucun match n'est calculé.
 */
export default function SilhouetteFloue({ taille, flou }: { taille: number; flou: number }) {
  return (
    <span
      aria-hidden="true"
      style={{
        display: "inline-block",
        width: taille,
        height: taille,
        borderRadius: "50%",
        overflow: "hidden",
        background: "#e3e3e3",
        flex: "none",
        verticalAlign: "middle",
      }}
    >
      <svg
        viewBox="0 0 40 40"
        width={taille}
        height={taille}
        style={{ display: "block", filter: flou > 0 ? `blur(${flou}px)` : "none", transition: "filter 0.5s ease" }}
      >
        <circle cx="20" cy="15" r="7.5" fill="#8f8f8f" />
        <path d="M5 40c0-9 6.5-15 15-15s15 6 15 15z" fill="#8f8f8f" />
      </svg>
    </span>
  );
}
