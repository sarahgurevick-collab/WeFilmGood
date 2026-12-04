/**
 * Le petit dessin « cliquez pour déposer un fichier » (04/12/2026, Sarah :
 * « il y a un dessin pour expliquer le clic ») : une flèche qui monte hors
 * d'un bac. Il prend la couleur du texte qui l'entoure.
 */
export default function IconeDeposer({ taille = 22 }: { taille?: number }) {
  return (
    <svg
      width={taille}
      height={taille}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M12 15V4" />
      <path d="M7.5 8.5 12 4l4.5 4.5" />
      <path d="M4 15v3a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-3" />
    </svg>
  );
}
