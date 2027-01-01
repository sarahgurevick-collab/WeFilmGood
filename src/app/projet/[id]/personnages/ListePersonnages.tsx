import { ordonnerPersonnagesFixe } from "../ordre-personnages";
import formStyles from "@/components/form.module.css";
import profilStyles from "@/app/profil/profil.module.css";
import { chargerProjetAModifier } from "../../blocs";
import styles from "../../blocs.module.css";
import { PORTRAIT_Y_DEFAUT } from "@/lib/portrait";
import ZoneEnregistrer from "./ZoneEnregistrer";
import ToutEnregistrer from "./ToutEnregistrer";
import AjouterPersonnage, { RetirerFicheVide } from "./AjouterPersonnage";
import BoutonRetirerPersonnage from "./BoutonRetirerPersonnage";
import CasePortrait from "./CasePortrait";
import ChercheurPortrait from "./ChercheurPortrait";
import { signerImages } from "../fichiers";
import { enregistrerPersonnage } from "./actions";
import CurseurPersonnage from "@/components/CurseurPersonnage";
import curseurStyles from "@/components/CurseurPersonnage.module.css";
import { criteresDuPersonnage, niveauDuPersonnage } from "@/lib/niveau-personnage";
import {
  AGES_TRANCHES,
  CHEVEUX_COULEURS,
  CHEVEUX_COUPES,
  CORPULENCES,
  EPOQUES,
  GENRES_PERSONNAGE,
  ORIGINES,
  SIGNES,
  TAILLES,
  TYPES,
  YEUX,
} from "./options";

type Personnage = {
  id: string;
  name: string;
  actor_name: string | null;
  legacy_id: number | null;
  created_at: string;
  photo_path: string | null;
  photo_x: number;
  photo_y: number;
  photo_proposee: boolean;
  character_type: string | null;
  gender: string | null;
  age_range: string | null;
  age_tranche: string | null;
  epoque: string | null;
  taille: string | null;
  corpulence: string | null;
  cheveux_couleur: string | null;
  cheveux_coupe: string | null;
  yeux: string | null;
  signes: string[] | null;
  signes_autre: string | null;
  origine: string | null;
  detail_caracteristique: string | null;
  allure: string | null;
  biography: string | null;
};

/**
 * Les personnages d'un projet : chacun a son cadre ; un cadre en pointillé,
 * en bas, pour en ajouter un ; « Tout enregistrer » tout en bas (03/11)
 * enregistre tous les cadres modifiés — plus de bouton par cadre (04/12). Affiché par le bloc 3 et, depuis le 04/12, dans la ligne « Les
 * personnages » de « Mes projets » (`retour`) : après un enregistrement, on
 * revient alors sur Mes projets, la ligne ouverte.
 */
export default async function ListePersonnages({
  projectId,
  erreur,
  enregistre,
  retour = false,
}: {
  projectId: string;
  erreur?: string;
  enregistre?: string;
  retour?: boolean;
}) {
  const id = projectId;
  const { supabase } = await chargerProjetAModifier(id, "personnages");

  const { data: personnages } = await supabase
    .from("characters")
    .select("id, name, actor_name, photo_path, photo_x, photo_y, photo_proposee, character_type, gender, age_range, legacy_id, created_at, age_tranche, epoque, taille, corpulence, cheveux_couleur, cheveux_coupe, yeux, signes, signes_autre, origine, detail_caracteristique, allure, biography")
    .eq("project_id", id)
    .returns<Personnage[]>();
  // La phrase sur le ComedyPitch sous « Quelques lignes » (21/12, Sarah) ne
  // paraît pas sur un projet d'animation, qui n'en reçoit jamais (15/11).
  const { data: techniques } = await supabase.from("projects").select("techniques").eq("id", id).maybeSingle<{ techniques: string[] | null }>();
  const comedypitch = !(techniques?.techniques ?? []).includes("animation");
  // Ordre fixe (05/11, Sarah) : rien ne bouge quand on ajoute une photo.
  const personnagesOrdonnes = ordonnerPersonnagesFixe(personnages ?? []);

  const urls = await signerImages(
    supabase,
    personnagesOrdonnes.map((p) => p.photo_path),
  );

  return (
    <>
      {enregistre && <p className={profilStyles.ok}>Personnages enregistrés.</p>}
      {erreur && <p className={formStyles.error}>{erreur}</p>}

      {personnagesOrdonnes.length > 0 && (
        <div className={styles.liste}>
          {personnagesOrdonnes.map((p) => (
            <FormulairePersonnage
              key={p.id}
              projectId={id}
              personnage={p}
              enregistre={enregistre === p.id || enregistre === "tous"}
              photo={p.photo_path ? (urls.get(p.photo_path) ?? null) : null}
              retour={retour}
              comedypitch={comedypitch}
            />
          ))}
        </div>
      )}

      <AjouterPersonnage
        ouvertDemblee={personnagesOrdonnes.length === 0}
        aDroite={<ToutEnregistrer projectId={id} />}
      >
        <FormulairePersonnage
          projectId={id}
          personnage={null}
          photo={null}
          retour={retour}
          premier={personnagesOrdonnes.length === 0}
          comedypitch={comedypitch}
        />
      </AjouterPersonnage>
    </>
  );
}

function FormulairePersonnage({
  projectId,
  personnage,
  photo,
  enregistre = false,
  retour = false,
  premier = false,
  comedypitch = false,
}: {
  /** Le projet peut recevoir des ComedyPitchs (pas d'animation) : la phrase des 300 caractères paraît. */
  comedypitch?: boolean;
  /** Aucun personnage encore : le champ du nom dit « Nom de votre 1er personnage ». */
  premier?: boolean;
  projectId: string;
  personnage: Personnage | null;
  photo: string | null;
  /** Ce cadre vient d'être enregistré : « Enregistré. » remplace le bouton jusqu'au prochain changement. */
  enregistre?: boolean;
  /** Affiché dans « Mes projets » : on y revient après l'enregistrement. */
  retour?: boolean;
}) {
  return (
    <form
      id={personnage ? `perso-${personnage.id}` : undefined}
      data-personnage=""
      className={`${styles.personnage} ${personnage ? "" : styles.nouveau}`}
      action={enregistrerPersonnage}
      encType="multipart/form-data"
    >
      <input type="hidden" name="project_id" value={projectId} />
      {personnage && <input type="hidden" name="character_id" value={personnage.id} />}
      {retour && <input type="hidden" name="retour" value="mes-projets" />}

      <CasePortrait
        photo={photo ?? null}
        x={personnage?.photo_x ?? 50}
        y={personnage?.photo_y ?? PORTRAIT_Y_DEFAUT}
        proposee={personnage?.photo_proposee ?? false}
      >
        {/* Plus de bouton sous le cadre (04/12) : un clic dans le cadre ouvre ce champ, caché. */}
        <input type="file" name="photo" accept="image/jpeg,image/png,image/webp,image/avif" hidden />
        {/* Plus de bouton sous le portrait (04/12) : « Tout enregistrer » s'en charge. */}
        <ZoneEnregistrer enregistre={enregistre} />
      </CasePortrait>

      <div className={styles.personnageChamps}>
        {/* Le nom s'écrit directement, comme le titre du projet dans le chapeau de
            Mes projets (04/12, Sarah) : plus d'étiquette au-dessus, le texte gris
            est dans le champ. */}
        <input
          type="text"
          name="name"
          required
          className={styles.nomPersonnage}
          aria-label="Nom du personnage"
          placeholder={premier ? "Nom de ton 1er personnage" : "Nom du personnage"}
          defaultValue={personnage?.name ?? ""}
        />

        <ChercheurPortrait
          nomInitial={personnage?.actor_name ?? ""}
        />

        {/* Le curseur de la fiche (01/01/2027, Sarah) : ce qui est rempli, ce qui manque. */}
        {personnage && (
          <div className={curseurStyles.liste}>
            <p>
              Fiche détaillée <CurseurPersonnage niveau={niveauDuPersonnage(personnage)} clair />
            </p>
            <ul>
              {criteresDuPersonnage(personnage).map((c) => (
                <li key={c.libelle} data-rempli={c.rempli}>
                  {c.libelle}
                </li>
              ))}
            </ul>
          </div>
        )}
        <div className={profilStyles.row}>
          <label className={formStyles.field}>
            <span>Rôle</span>
            <select name="character_type" defaultValue={personnage?.character_type ?? ""}>
              <option value="">Non précisé</option>
              {TYPES.map((t) => (
                <option key={t.value} value={t.value}>
                  {t.label}
                </option>
              ))}
            </select>
          </label>
          <label className={formStyles.field}>
            <span>Le personnage est…</span>
            <select name="gender" defaultValue={personnage?.gender ?? ""}>
              <option value="">Non précisé</option>
              {GENRES_PERSONNAGE.map((g) => (
                <option key={g.value} value={g.value}>
                  {g.label}
                </option>
              ))}
            </select>
          </label>
          <label className={formStyles.field}>
            <span>Âge</span>
            <select name="age_tranche" defaultValue={personnage?.age_tranche ?? ""}>
              <option value="">Non précisé</option>
              {AGES_TRANCHES.map((a) => (
                <option key={a.value} value={a.value}>
                  {a.label}
                </option>
              ))}
            </select>
          </label>
        </div>

        <div className={profilStyles.row}>
          <label className={formStyles.field}>
            <span>Époque</span>
            <select name="epoque" defaultValue={personnage?.epoque ?? ""}>
              <option value="">Non précisé</option>
              {EPOQUES.map((o) => (
                <option key={o.value} value={o.value}>
                  {o.label}
                </option>
              ))}
            </select>
          </label>
          <label className={formStyles.field}>
            <span>Origine apparente</span>
            <select name="origine" defaultValue={personnage?.origine ?? ""}>
              <option value="">Non précisé</option>
              {ORIGINES.map((o) => (
                <option key={o.value} value={o.value}>
                  {o.label}
                </option>
              ))}
            </select>
          </label>
        </div>

        <fieldset className={styles.groupePhysique}>
          <legend>Physique</legend>
          <div className={profilStyles.row}>
          <label className={formStyles.field}>
            <span>Taille</span>
            <select name="taille" defaultValue={personnage?.taille ?? ""}>
              <option value="">Non précisé</option>
              {TAILLES.map((o) => (
                <option key={o.value} value={o.value}>
                  {o.label}
                </option>
              ))}
            </select>
          </label>
          <label className={formStyles.field}>
            <span>Corpulence</span>
            <select name="corpulence" defaultValue={personnage?.corpulence ?? ""}>
              <option value="">Non précisé</option>
              {CORPULENCES.map((o) => (
                <option key={o.value} value={o.value}>
                  {o.label}
                </option>
              ))}
            </select>
          </label>
          </div>
          <div className={profilStyles.row}>
          <label className={formStyles.field}>
            <span>Cheveux</span>
            <select name="cheveux_couleur" defaultValue={personnage?.cheveux_couleur ?? ""}>
              <option value="">Non précisé</option>
              {CHEVEUX_COULEURS.map((o) => (
                <option key={o.value} value={o.value}>
                  {o.label}
                </option>
              ))}
            </select>
          </label>
          <label className={formStyles.field}>
            <span>Coupe</span>
            <select name="cheveux_coupe" defaultValue={personnage?.cheveux_coupe ?? ""}>
              <option value="">Non précisé</option>
              {CHEVEUX_COUPES.map((o) => (
                <option key={o.value} value={o.value}>
                  {o.label}
                </option>
              ))}
            </select>
          </label>
          <label className={formStyles.field}>
            <span>Yeux</span>
            <select name="yeux" defaultValue={personnage?.yeux ?? ""}>
              <option value="">Non précisé</option>
              {YEUX.map((o) => (
                <option key={o.value} value={o.value}>
                  {o.label}
                </option>
              ))}
            </select>
          </label>
          </div>
          <div className={styles.signes}>
            {SIGNES.map((o) => (
              <label key={o.value} className={styles.signe}>
                <input type="checkbox" name="signes" value={o.value} defaultChecked={personnage?.signes?.includes(o.value) ?? false} />
                {o.label}
              </label>
            ))}
          </div>
          <label className={formStyles.field}>
            <span>Autre</span>
            <input type="text" name="signes_autre" maxLength={120} defaultValue={personnage?.signes_autre ?? ""} />
          </label>
        </fieldset>

        <label className={formStyles.field}>
          <span>Détail caractéristique</span>
          <input
            type="text"
            name="detail_caracteristique"
            maxLength={300}
            placeholder="Par exemple : beauté juvénile aux traits marqués par l’alcool"
            defaultValue={personnage?.detail_caracteristique ?? ""}
          />
        </label>

        <label className={formStyles.field}>
          <span>Métier ou allure</span>
          <input
            type="text"
            name="allure"
            maxLength={120}
            placeholder="Infirmière, clochard, costume trois pièces…"
            defaultValue={personnage?.allure ?? ""}
          />
        </label>

        <label className={formStyles.field}>
          <span>Quelques lignes</span>
          <textarea
            name="biography"
            rows={4}
            placeholder="Qui est-il ? Que veut-il ? Qu'est-ce qui l'en empêche ? Si tu penses à un·e comédien·ne pour ce rôle, nomme-le·la ici (« dans l'esprit de Juliette Binoche ») : les producteurs et directeurs de casting le retrouveront dans les Galaxies."
            defaultValue={personnage?.biography ?? ""}
          />
          {/* La phrase de Sarah du 21/12 (« un minimum de 300 caractères pour qu'il puisse être
              éligible au ComedyPitch ») est retirée : la barrière n'existe plus (01/01/2027). */}
        </label>

        <div className={styles.piedPersonnage}>
          {personnage ? <BoutonRetirerPersonnage /> : <RetirerFicheVide />}
        </div>
      </div>
    </form>
  );
}
