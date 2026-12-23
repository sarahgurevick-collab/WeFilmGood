import SilhouetteFloue from "@/components/SilhouetteFloue";
import { MIN_REPONSES } from "@/lib/cinematch-constantes";
import { TEXTES } from "./textes";

/**
 * La récompense montrée avant les questions (23/12/2026, Sarah : « Oui,
 * code-la ») : à la place du match, tant qu'il n'y a pas douze réponses,
 * une silhouette floue et une jauge à douze crans. Chaque réponse allume un
 * cran et rend la silhouette un peu plus nette ; à la douzième, la vraie
 * carte du match (ResultatMatch) prend sa place.
 *
 * Aucun texte nouveau : le titre est celui de la carte du match, et la
 * phrase qui dit combien il manque de réponses est juste au-dessus.
 */
export default function MatchFlou({ nbReponses }: { nbReponses: number }) {
  const n = Math.max(0, Math.min(MIN_REPONSES, nbReponses));
  return (
    <section
      aria-label={TEXTES.resultatTitre}
      style={{
        margin: "24px 0",
        padding: "24px",
        border: "2px solid var(--rouge-wfg, #da2c25)",
        borderRadius: 12,
        textAlign: "center",
      }}
    >
      <SilhouetteFloue taille={72} flou={Math.round(8 * (1 - n / MIN_REPONSES) * 10) / 10} />
      <p style={{ margin: "10px 0 14px", fontWeight: 700 }}>{TEXTES.resultatTitre}</p>
      <div
        role="img"
        aria-label={`${n} / ${MIN_REPONSES}`}
        style={{ display: "flex", justifyContent: "center", gap: 6, flexWrap: "wrap" }}
      >
        {Array.from({ length: MIN_REPONSES }, (_, i) => (
          <span
            key={i}
            style={{
              width: 20,
              height: 8,
              borderRadius: 4,
              background: i < n ? "var(--rouge-wfg, #da2c25)" : "#e3e3e3",
              transition: "background 0.3s ease",
            }}
          />
        ))}
      </div>
    </section>
  );
}
