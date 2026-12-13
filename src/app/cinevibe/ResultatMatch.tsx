import Link from "next/link";
import AffichePreferee from "@/components/AffichePreferee";
import AvatarMembre from "@/components/AvatarMembre";
import formStyles from "@/components/form.module.css";
import type { Match } from "@/lib/cinematch";
import { lettreDuMetier } from "@/lib/lettre-metier";
import { TEXTES } from "./textes";

/**
 * Le meilleur match (21/10/2026, Sarah) : sa photo (nette si le nom est
 * visible, floutée sinon ; la lettre du métier sans photo), le pourcentage,
 * « Votre meilleur match : 6 réponses identiques sur 13 questions », le
 * métier et le pays (« Producteur · Singapour ») ; le nom seulement avec un
 * profil complet ET une adhésion (`nom` n'est fourni que dans ce cas ;
 * `profileId` mène à sa fiche). Sans adhésion on renvoie vers l'adhésion,
 * avec une adhésion mais un profil incomplet vers le profil.
 */
export default function ResultatMatch({
  match,
  adherent = false,
  nom,
  photo,
  connecte = false,
  sansFiche = false,
  films = [],
}: {
  match: Match | null;
  adherent?: boolean;
  nom?: string | null;
  photo?: string | null;
  connecte?: boolean;
  /** Le match d'un CinéFan : son prénom, sans lien vers une fiche (07/12/2026). */
  sansFiche?: boolean;
  /** Les 3 films préférés du match d'un CinéFan (09/12/2026). */
  films?: { id: string; titre: string; film_id: number | null }[];
}) {
  if (!match) {
    return <p className={formStyles.hint}>{TEXTES.aucunMatch}</p>;
  }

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
      <div style={{ display: "flex", justifyContent: "center" }}>
        <AvatarMembre src={photo ?? null} lettre={sansFiche && nom ? nom.trim().charAt(0).toUpperCase() : lettreDuMetier(match.metier)} taille={72} />
      </div>
      <p style={{ fontSize: 44, fontWeight: 800, margin: "6px 0", color: "var(--rouge-wfg, #da2c25)" }}>
        {match.pourcentage} %
      </p>
      <p style={{ margin: 0, fontWeight: 700 }}>
        {TEXTES.resultatTitre} : {TEXTES.resultatPoids(match.communes, match.comparees)}
      </p>

      {(match.metier || match.pays) && (
        <p style={{ margin: "12px 0 0", fontWeight: 600 }}>
          {[match.metier, match.pays].filter(Boolean).join(" · ")}
        </p>
      )}

      {nom && sansFiche ? (
        <>
          <p style={{ margin: "16px 0 0" }}>
            <strong>{nom}</strong>
          </p>
          {films.length > 0 && (
            <div style={{ margin: "16px auto 0", maxWidth: 340 }}>
              <p className={formStyles.hint} style={{ margin: "0 0 8px" }}>Ses 3 films préférés</p>
              <div style={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: 10, textAlign: "left" }}>
                {films.map((f) => (
                  <AffichePreferee key={f.id} id={f.id} titre={f.titre} avecAffiche={f.film_id != null} />
                ))}
              </div>
            </div>
          )}
        </>
      ) : nom ? (
        <p style={{ margin: "16px 0 0" }}>
          <Link href={`/membres/${match.profileId}`}>
            <strong>{nom}</strong> — {TEXTES.voirProfil}
          </Link>
        </p>
      ) : connecte && adherent ? (
        <p className={formStyles.hint} style={{ margin: "16px 0 0" }}>
          {TEXTES.nomProfilIncomplet} <Link href="/profil">{TEXTES.voirProfilIncomplet}</Link>
        </p>
      ) : (
        <p className={formStyles.hint} style={{ margin: "16px 0 0" }}>
          {TEXTES.nomReserve} <Link href="/adhesion">{TEXTES.voirAdhesion}</Link>
        </p>
      )}
    </section>
  );
}
