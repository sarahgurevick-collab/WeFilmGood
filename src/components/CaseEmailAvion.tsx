import BoutonAvion from "@/components/BoutonAvion";
import { continuer } from "@/app/connexion/actions";
import styles from "./CaseEmailAvion.module.css";

/**
 * L'entrée du site en une case (07/12, Sarah : « J'aurais aimé le mettre sur
 * la page "home" », « aussi valable pour les cinéfans qui s'inscrivent au
 * CinéCrush ») : l'adresse email et le bouton-avion. C'est le premier écran
 * de /connexion, posé ailleurs : adresse connue, le lien de connexion part ;
 * adresse nouvelle, on arrive sur l'écran « Prénom / Nom » de /connexion.
 * La mention des conditions d'utilisation est dans l'email du lien.
 *
 * `next` : la page où mène le lien reçu par email.
 * `cinefan` (« Rejoins les CinéFans », sous l'orbite de l'accueil) : une
 * adresse nouvelle reçoit tout de suite son lien d'activation, pour un profil
 * réduit à l'adresse et rangé CinéFan — le même que celui de CinéVibe.
 */
export default function CaseEmailAvion({
  label,
  next = "",
  hauteur = 48,
  lettre,
  aGauche = false,
  cinefan = false,
  pro = false,
  metier = null,
  fete = false,
  exemple = "toi@exemple.com",
  avionAttend = false,
}: {
  /** L'habit de fête des 10 ans (voir BoutonAvion) ; le retirer = bouton rouge. */
  fete?: boolean;
  label: React.ReactNode;
  /** Le texte gris de la case vide. */
  exemple?: string;
  /** Le bouton-avion n'apparaît qu'une fois l'adresse complète (17/12, Sarah). */
  avionAttend?: boolean;
  next?: string;
  hauteur?: number;
  lettre?: number;
  aGauche?: boolean;
  /** Une adresse nouvelle devient un profil CinéFan, sans écran « Prénom / Nom ». */
  cinefan?: boolean;
  /** Sous les métiers de l'accueil : l'email part sans écran « Prénom / Nom ». */
  pro?: boolean;
  /** Le métier cliqué, coché d'avance dans le nouveau profil. */
  metier?: string | null;
}) {
  return (
    <form action={continuer} className={`${styles.case} ${aGauche ? styles.aGauche : ""} ${avionAttend ? styles.attend : ""}`}>
      <input type="hidden" name="next" value={next} />
      {cinefan && <input type="hidden" name="comme" value="cinefan" />}
      {pro && <input type="hidden" name="comme" value="pro" />}
      {pro && metier && <input type="hidden" name="metier" value={metier} />}
      {/* Le piège à robots de /connexion : une case invisible qui doit rester vide. */}
      <div aria-hidden="true" style={{ position: "absolute", left: "-10000px", width: 1, height: 1, overflow: "hidden" }}>
        <label>
          Site internet
          <input type="text" name="website" tabIndex={-1} autoComplete="off" defaultValue="" />
        </label>
      </div>
      <input
        type="email"
        name="email"
        required
        autoComplete="email"
        placeholder={exemple}
        // Le navigateur accepte « a@b » : ici l'adresse doit aller jusqu'au « .fr ».
        pattern={avionAttend ? "[^\\s@]+@[^\\s@]+\\.[^\\s@]{2,}" : undefined}
        aria-label="Adresse email"
        className={styles.champ}
        style={{ height: hauteur }}
      />
      <BoutonAvion label={label} hauteur={hauteur} lettre={lettre} fete={fete} />
    </form>
  );
}
