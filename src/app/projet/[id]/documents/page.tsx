import { phraseAdherent } from "@/lib/adhesion-en-cours";
import EnvoiLectureCguv from "@/components/EnvoiLectureCguv";
import Link from "next/link";
import formStyles from "@/components/form.module.css";
import ChampFichier from "@/components/ChampFichier";
import profilStyles from "@/app/profil/profil.module.css";
import BlocProjet from "../../BlocProjet";
import { chargerProjetAModifier } from "../../blocs";
import styles from "../../blocs.module.css";
import { signerImages } from "../fichiers";
import { modeHelloAsso, testeurPaiement } from "@/lib/helloasso";
import { basculerAutorisationStoryPitch, enregistrerDocuments } from "./actions";
import BoutonRetirerPhoto from "./BoutonRetirerPhoto";
import ZoneMoodboard from "./ZoneMoodboard";
import FilmsProches, { type FilmCite } from "./FilmsProches";
import ImagePresentation from "./ImagePresentation";
import EnvoiVideopitch, { type DepotAffiche } from "./EnvoiVideopitch";
import VideopitchLecteur from "@/components/VideopitchLecteur";
import { createAdminClient } from "@/lib/supabase/admin";
import AvoirDepotBloc from "@/components/AvoirDepotBloc";
import { avoirDisponible, avoirOuvert } from "@/lib/avoir-depot";
import { prixLectureCentimes } from "@/lib/lecture-paiement";
import { euros } from "@/lib/euros";
import { lienPdfAuLieuDe } from "@/lib/coffre";

type Fichier = { id: string; kind: string; storage_path: string; original_name: string | null };

/**
 * Bloc 2 : les documents. L'image de présentation — celle de la
 * pitchothèque —, le Moodboard, qui n'apparaît que sur la fiche, et le
 * scénario en PDF, confidentiel.
 */
export default async function DocumentsPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ erreur?: string; cree?: string; enregistre?: string; paiement?: string; avoir?: string }>;
}) {
  const { id } = await params;
  const { erreur, cree, enregistre, paiement, avoir: avoirPris } = await searchParams;
  const { supabase, projet, user } = await chargerProjetAModifier(id, "documents");

  const { data: fichiers } = await supabase
    .from("project_files")
    .select("id, kind, storage_path, original_name")
    .eq("project_id", id)
    .order("uploaded_at", { ascending: true })
    .returns<Fichier[]>();

  const vignette = (fichiers ?? []).filter((f) => f.kind === "vignette").at(-1) ?? null;
  // L'image complète, pour pouvoir la repositionner : l'origine si elle existe.
  const origine = (fichiers ?? []).filter((f) => f.kind === "vignette_origine").at(-1) ?? null;
  const aPositionner = origine ?? vignette;
  const moodboard = (fichiers ?? []).filter((f) => f.kind === "moodboard");
  const scenario = (fichiers ?? []).filter((f) => f.kind === "scenario").at(-1) ?? null;
  const urls = await signerImages(supabase, [
    aPositionner?.storage_path,
    ...moodboard.map((m) => m.storage_path),
  ]);
  const accept = "image/jpeg,image/png,image/webp,image/avif";

  // Les films ou séries proches du projet, cités par l'auteur (23/11) : le
  // titre vient de la base des films quand il y a été trouvé.
  const [{ data: citesBruts }, { data: trouvesBruts }] = await Promise.all([
    supabase
      .from("projet_films_proches")
      .select("id, titre, film_id")
      .eq("project_id", id)
      .order("created_at", { ascending: true })
      .returns<{ id: string; titre: string; film_id: number | null }[]>(),
    supabase.rpc("films_proches_cites", { p_project: id }),
  ]);
  const details = new Map(
    ((trouvesBruts ?? []) as { film_id: number; annee: number | null; realisateur: string | null }[]).map((f) => [f.film_id, f]),
  );
  const filmsCites: FilmCite[] = (citesBruts ?? []).map((c) => ({
    id: c.id,
    titre: c.titre,
    annee: (c.film_id && details.get(c.film_id)?.annee) || null,
    realisateur: (c.film_id && details.get(c.film_id)?.realisateur) || null,
  }));

  // Le scénario se relit dans la page, page par page, comme sur WFG 1
  // (22/11, remarque d'un auteur reprise par Sarah). Lien signé une heure,
  // demandé avec le client à privilèges. Pendant la lecture, il n'est plus
  // montré à l'auteur (23/11, voir plus bas). La page n'est ouverte
  // qu'au porteur du projet et à l'administration (chargerProjetAModifier).
  let lienScenario: string | null = null;
  if (scenario) {
    const { data: signe } = await (createAdminClient() ?? supabase).storage
      .from("scenarios")
      .createSignedUrl(scenario.storage_path, 60 * 60);
    lienScenario = lienPdfAuLieuDe(signe?.signedUrl, scenario.storage_path);
  }

  // Le StoryPitch (22/10) : ce qui est en ligne (Vimeo), ce qui attend, et
  // si la personne peut en déposer un — voir plus bas.
  const [{ data: videopitchEnLigne }, { data: depots }, { data: adherent }, { data: estAdmin }, { data: autorisation }] = await Promise.all([
    supabase.from("project_videopitchs").select("videopitch_fr, videopitch_en").eq("project_id", id).maybeSingle(),
    supabase
      .from("videopitch_depots")
      .select("id, langue, etat, nom_origine, motif_refus, cree_le")
      .eq("project_id", id)
      .eq("genre", "videopitch")
      .order("cree_le", { ascending: false })
      .returns<DepotAffiche[]>(),
    supabase.rpc("a_une_adhesion_active", { p_profile_id: projet.owner_id }),
    supabase.rpc("is_admin"),
    supabase.from("storypitch_autorises").select("project_id").eq("project_id", id).maybeSingle(),
  ]);
  // « Vous êtes adhérent·e annuel·le… » (27/11, Sarah) : au-dessus du prix de la lecture.
  const rappelAdherent = adherent === true ? await phraseAdherent(supabase, projet.owner_id) : null;
  // L'avoir du dépôt précédent (09/12, Sarah ; 0388) : 7 € de moins sur ce
  // dépôt, ou 2 soleils. Textes en attente de validation : administration
  // seule tant que AVOIR_DEPOT n'est pas ouvert.
  const avoir =
    adherent === true && avoirOuvert(estAdmin === true) ? await avoirDisponible(supabase, projet.owner_id) : null;
  const prixAffiche = euros(prixLectureCentimes(adherent === true) / 100);
  const prixAvecAvoir = avoir
    ? euros((prixLectureCentimes(true) - avoir.amount_cents) / 100)
    : null;
  // « Envoyer » (09/11) : la lecture se paie 60 €, 50 € pour un adhérent (11/11). Le bouton
  // paraît quand le scénario est là, tant que le projet n'a pas déjà été
  // envoyé ou lu. En mode test (compte HelloAsso de test), seule
  // l'administration le voit : personne d'autre ne paie avec une fausse carte.
  const [{ data: statutProjet }, { data: etatBrut }, { data: demandesPayees }, { data: enCoursLe }] = await Promise.all([
    supabase.from("projects").select("status").eq("id", id).maybeSingle<{ status: string }>(),
    supabase.rpc("etat_de_lecture", { p_project_id: id }),
    supabase
      .from("lecture_demandes")
      .select("paid_at")
      .eq("project_id", id)
      .eq("status", "payee")
      .order("paid_at", { ascending: false })
      .limit(1)
      .returns<{ paid_at: string | null }[]>(),
    // La lecture payée dont l'analyse n'est pas encore rendue.
    supabase.rpc("lecture_demande_en_cours", { p_project_id: id }),
  ]);
  // Pendant la lecture (dès qu'un lecteur a le projet, jusqu'à la
  // publication de l'analyse), l'auteur ne peut plus changer son scénario
  // (11/11, Sarah) ; ensuite il dépose sa version retravaillée, qui écrase
  // l'ancienne. Tant que le projet attend dans la file sans lecteur, il
  // peut encore le remplacer (23/11, Sarah). La base fait respecter la
  // règle (migrations 0254, 0255 et 0319).
  const { data: enLecture } = await supabase.rpc("scenario_en_lecture", { p_project_id: id });
  // L'administration non plus (23/11, Sarah : « il ne faut absolument pas
  // changer le scénario pendant que la lecture est en cours ») : elle le lit
  // depuis la fiche projet.
  const scenarioModifiable = enLecture !== true;
  // Un scénario déjà passé chez un lecteur ne se remontre plus jamais à
  // son auteur, même après l'analyse (23/11, Sarah : « Non, jamais ») ; il
  // ne voit que le champ pour déposer sa nouvelle version (0322). Le fichier
  // reste dans le stockage. L'administration ne le voit plus ici non plus
  // (10/12, Sarah : « Je crois toujours que l'auteur le voit. Si j'en ai
  // besoin, je passe le chercher en admin ») : la page montre ce que voit
  // l'auteur.
  const { data: scenarioDejaLu } = await supabase.rpc("scenario_deja_parti_en_lecture", { p_project_id: id });
  const scenarioVisible = scenarioModifiable && scenarioDejaLu !== true;
  // Une lecture en réserve (03/12, Sarah) : déjà payée sur WFG 1. Ni prix
  // ni HelloAsso à l'écran, « Envoyer » fait partir le projet (0361).
  const { count: reserves } = await supabase
    .from("lectures_en_reserve")
    .select("id", { count: "exact", head: true })
    .eq("profile_id", projet.owner_id)
    .is("utilisee_le", null);
  const enReserve = (reserves ?? 0) > 0;
  const test = modeHelloAsso() === "sandbox";
  const peutPayer = !test || estAdmin === true || testeurPaiement(user?.id);
  const envoyeLe = (demandesPayees ?? [])[0]?.paid_at ?? null;
  // « Envoyé » = une lecture payée attend encore son analyse.
  const dejaEnvoye = !!enCoursLe;
  const etatLecture = ((etatBrut ?? []) as { etat: string }[])[0]?.etat ?? null;
  const dejaLu =
    etatLecture !== null || !["brouillon", "depose"].includes(statutProjet?.status ?? "");
  // « Nouvelle analyse » : l'analyse est rendue, l'auteur a retravaillé sa
  // version et la renvoie sur la même fiche.
  const nouvelleAnalyse = !dejaEnvoye && etatLecture === "disponible";

  // Qui peut déposer un StoryPitch (09/11, Sarah : « Quand on paye 50 euros,
  // on a un retour de lecture et on doit mettre un StoryPitch associé au
  // projet. Quand on est adhérent […] on peut ajouter un StoryPitch sans
  // avoir à rien repayer ») : le porteur dont la lecture de ce projet est
  // payée, le porteur adhérent, ou l'administration.
  const peutDeposerVideopitch = dejaEnvoye || adherent === true || estAdmin === true || !!autorisation;

  const dernierParLangue = (["fr", "en"] as const)
    .map((l) => (depots ?? []).find((d) => d.langue === l))
    .filter((d): d is DepotAffiche => Boolean(d));

  // « Envoyer » (20/11, Sarah) : sous le scénario, dans le même formulaire,
  // pour qu'on ne le prenne pas pour le bouton du StoryPitch. Il enregistre
  // d'abord le scénario choisi, puis mène à la page de paiement. Quand le
  // scénario n'est plus modifiable (lecture en cours), il reste après le
  // formulaire.
  // Une nouvelle lecture demande un nouveau scénario (23/11, Sarah) : celui
  // qui a déjà été lu, que l'auteur ne voit plus, ne se renvoie pas.
  const scenarioAEnvoyer = !!scenario && scenarioDejaLu !== true;
  const blocEnvoi =
    peutPayer && (dejaEnvoye || !dejaLu || nouvelleAnalyse) ? (
      <div style={{ marginTop: 24 }}>
              <h2 className={styles.sousTitre}>Envoyer à la lecture</h2>
              {dejaEnvoye ? (
                <p className={formStyles.hint}>
                  Projet envoyé à la lecture
                  {envoyeLe
                    ? ` le ${new Date(envoyeLe).toLocaleDateString("fr-FR", {
                        timeZone: "Europe/Paris",
                        day: "numeric",
                        month: "long",
                        year: "numeric",
                      })}`
                    : ""}
                  .
                </p>
              ) : (
                <>
                  {rappelAdherent && <p style={{ marginBottom: 8 }}>{rappelAdherent}</p>}
                  <p className={formStyles.hint}>
                    {nouvelleAnalyse
                      ? "Nouvelle lecture et analyse de ton scénario retravaillé"
                      : "Lecture et analyse de ton scénario"}
                    {enReserve
                      ? "."
                      : avoir && prixAvecAvoir
                        ? ` : ${prixAvecAvoir} € avec ton avoir de ${euros(avoir.amount_cents / 100)} €. Le paiement passe par HelloAsso.`
                        : ` : ${prixAffiche} €. Le paiement passe par HelloAsso.`}
                  </p>
                  {paiement === "erreur" && (
                    <p className={formStyles.error}>
                      Le paiement n&apos;a pas pu démarrer. Réessaie dans un instant, ou écris-nous.
                    </p>
                  )}
                  {scenarioAEnvoyer && vignette ? (
                    <div style={{ marginTop: 12 }}>
                      <EnvoiLectureCguv className={formStyles.submit} caseVisible={!enReserve}>
                        Envoyer
                      </EnvoiLectureCguv>
                    </div>
                  ) : (
                    <p className={formStyles.hint}>
                      {!scenarioAEnvoyer
                        ? "Enregistre d'abord ton scénario (PDF) pour l'envoyer à la lecture."
                        : "Enregistre d'abord l'image de présentation de ton projet pour l'envoyer à la lecture."}
                    </p>
                  )}
                  {test && (
                    <p className={formStyles.hint} style={{ marginTop: 8 }}>
                      Mode test : paiement sur le compte HelloAsso de test, avec une fausse carte.
                      Visible de l&apos;administration et des testeurs seulement.
                    </p>
                  )}
                </>
              )}
            </div>
    ) : null;

  return (
    <BlocProjet actif="documents" projet={projet}>
      {cree && (
        <p className={profilStyles.ok}>
          Ta fiche « {projet.title} » est créée. Passons aux documents — ou plus tard, si tu
          préfères : tout est déjà enregistré.
        </p>
      )}
      {enregistre && <p className={profilStyles.ok}>Documents enregistrés.</p>}

      <form
        className={formStyles.form}
        action={enregistrerDocuments}
        encType="multipart/form-data"
        style={{ marginTop: 16 }}
      >
        <input type="hidden" name="project_id" value={projet.id} />
        {erreur && <p className={formStyles.error}>{erreur}</p>}

        <h2 className={styles.sousTitre}>L&apos;image de présentation</h2>
        <p className={formStyles.hint}>
          C&apos;est elle qui représente ton projet dans les Galaxies, et en haut de ta
          fiche. Format 16/9 (paysage), JPG, PNG, WebP ou AVIF. N&apos;y fais figurer ni ton nom ni le
          titre.
        </p>
        <ImagePresentation
          urlActuelle={aPositionner ? (urls.get(aPositionner.storage_path) ?? null) : null}
          accept={accept}
          aUneImage={!!vignette}
        />

        <h2 className={styles.sousTitre}>Moodboard</h2>
        <p className={formStyles.hint}>
          Des images d&apos;ambiance — références de films qui t&apos;ont inspiré, lumières,
          lieux, visages — qui donnent le ton de ton film. Le Moodboard peut être consulté par
          les lecteurs en validant la case au moment du dépôt du projet à la lecture.
        </p>
        {/* Phrase validée par Sarah le 22/11 : le cadre est fait pour des photos isolées. */}
        <p className={formStyles.hint}>
          Une photo par image : évite les pages de dossier qui en regroupent plusieurs.
        </p>
        {/* Demande de Sarah du 23/11 : les auteurs déposent des images IA. */}
        <p className={formStyles.hint}>
          Un Moodboard en images générées par IA vaut mieux que rien, mais nous préférons de
          vraies photos : des décors trouvés sur internet ou des images de films qui t&apos;ont
          inspiré.
        </p>
        {moodboard.length > 0 && (
          <ul className={styles.grilleImages}>
            {moodboard.map((m) => (
              <li key={m.id}>
                {urls.get(m.storage_path) && <img src={urls.get(m.storage_path)} alt="" />}
                <BoutonRetirerPhoto projectId={projet.id} fileId={m.id} />
              </li>
            ))}
          </ul>
        )}
        {/* Plus de limite au nombre de photos (14/10, Sarah). */}
        <div className={formStyles.field}>
          <span>{moodboard.length ? "Ajouter des photos" : "Choisir des photos"}</span>
          <ZoneMoodboard projectId={projet.id} />
          <span className={formStyles.hint}>Tu peux en glisser ou en choisir plusieurs à la fois.</span>
        </div>

        <h2 className={styles.sousTitre}>Mes références</h2>
        <p className={formStyles.hint}>
          Cite au moins 3 films ou séries qui se rapprochent de ton projet. Tape un titre :
          s&apos;il est dans notre base, choisis-le dans la liste ; sinon, ajoute-le tel que
          tu l&apos;as écrit.
        </p>
        <FilmsProches projectId={projet.id} films={filmsCites} />

        {/* Une fois le scénario parti en lecture (un lecteur a le projet), il
            quitte la page : l'auteur ne peut plus le changer, il ne le voit
            donc plus (23/11, Sarah). Il revient avec le dépôt de la version
            retravaillée, après l'analyse. Pareil pour l'administration. */}
        {scenarioModifiable && <h2 className={styles.sousTitre}>Le scénario</h2>}
        {scenarioVisible && scenario && lienScenario && (
          <>
            <p className={formStyles.hint}>
              <a href={lienScenario} target="_blank" rel="noopener noreferrer">
                {scenario.original_name ?? "scenario.pdf"}
              </a>
            </p>
            <iframe
              src={lienScenario}
              title={scenario.original_name ?? "Scénario"}
              style={{ width: "100%", height: "80vh", minHeight: 480, border: "1px solid #ccc", background: "#fff", marginBottom: 16 }}
            />
          </>
        )}
        {scenarioModifiable && (
          <>
            <label className={formStyles.field}>
              <span>{scenario && scenarioVisible ? "Remplacer le scénario (PDF)" : "Scénario (PDF)"}</span>
              <ChampFichier name="scenario" accept="application/pdf" />
              <span className={formStyles.hint}>
                Confidentiel : seuls toi, les lecteurs qui en seront chargés et
                l&apos;équipe de la Maison des Scénaristes/WeFilmGood y auront accès.
              </span>
            </label>
          </>
        )}
        {scenarioModifiable && blocEnvoi}

        <div className={profilStyles.pied}>
          {/* Rien n'est enregistré sans le bouton : la flèche ramène à « Mes projets » (01/10). */}
          <Link href={`/mes-projets?projet=${id}`} className={profilStyles.lienDiscret}>
            ← Annuler
          </Link>
          <button type="submit" className={formStyles.submit}>
            Enregistrer
          </button>
        </div>
      </form>

      {!scenarioModifiable && blocEnvoi}
      {avoirPris === "soleils" && (
        <p className={profilStyles.ok}>1 soleil a été ajouté.</p>
      )}
      {avoir && projet.owner_id === user?.id && <AvoirDepotBloc avoir={avoir} projectId={projet.id} />}
      {paiement === "bientot" && (
        <p className={formStyles.hint}>Le paiement en ligne ouvre très bientôt.</p>
      )}

      {/* Le StoryPitch s'envoie à part du formulaire : la vidéo part par
          morceaux dès le clic, sans passer par « Enregistrer ». */}
      <h2 className={styles.sousTitre} style={{ marginTop: 32 }}>Le StoryPitch</h2>
      <p className={formStyles.hint}>
        Deux minutes face caméra pour donner envie de lire ton scénario. Visible des membres
        adhérents sur ta fiche, après un regard de l&apos;équipe.
      </p>
      {(videopitchEnLigne?.videopitch_fr || videopitchEnLigne?.videopitch_en) && (
        <div style={{ maxWidth: 640, margin: "12px 0" }}>
          <VideopitchLecteur
            fr={videopitchEnLigne.videopitch_fr ?? null}
            en={videopitchEnLigne.videopitch_en ?? null}
            titre={projet.title}
          />
        </div>
      )}
      {peutDeposerVideopitch ? (
        <EnvoiVideopitch
          projectId={projet.id}
          enLigne={{ fr: !!videopitchEnLigne?.videopitch_fr, en: !!videopitchEnLigne?.videopitch_en }}
          depots={dernierParLangue}
        />
      ) : (
        <p className={formStyles.hint}>
          L&apos;envoi d&apos;un StoryPitch est compris dans les 60 € de la lecture, et dans
          l&apos;adhésion. <Link href="/adhesion">Adhérer</Link>
        </p>
      )}
      {estAdmin === true && (
        <form action={basculerAutorisationStoryPitch} style={{ marginTop: 16 }}>
          <input type="hidden" name="project_id" value={projet.id} />
          <input type="hidden" name="autoriser" value={autorisation ? "non" : "oui"} />
          <button type="submit" className={formStyles.submit}>
            {autorisation
              ? "Admin : retirer l'accès au dépôt de StoryPitch"
              : "Admin : ouvrir le dépôt de StoryPitch à ce projet"}
          </button>
        </form>
      )}
    </BlocProjet>
  );
}
