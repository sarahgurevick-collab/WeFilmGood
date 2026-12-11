import Link from "next/link";
import { phraseAdherent } from "@/lib/adhesion-en-cours";
import formStyles from "@/components/form.module.css";
import ChampFichier from "@/components/ChampFichier";
import Explication from "@/components/Explication";
import profilStyles from "@/app/profil/profil.module.css";
import { chargerProjetAModifier } from "@/app/projet/blocs";
import { enregistrerDocuments } from "@/app/projet/[id]/documents/actions";
import { modeHelloAsso, testeurPaiement } from "@/lib/helloasso";
import { createAdminClient } from "@/lib/supabase/admin";
import { avoirDisponible, avoirOuvert } from "@/lib/avoir-depot";
import { prixLectureCentimes } from "@/lib/lecture-paiement";
import { euros } from "@/lib/euros";
import { lienPdfAuLieuDe } from "@/lib/coffre";

/**
 * Le scénario dans sa ligne de « Mes projets » (04/12/2026, Sarah : « c'est
 * juste la mise en page qui change »). Ce qui s'affiche et les textes sont
 * ceux du bloc « Documents » (projet/[id]/documents/page.tsx) : mêmes
 * conditions, même formulaire, mêmes actions — qui revérifient tout côté
 * serveur (lecture en cours, paiement, scénario déjà lu). Seul le retour
 * change : le champ caché « retour » ramène ici après l'enregistrement.
 * Tant que les deux écrans existent, une règle changée là-bas se change ici.
 */
export default async function ScenarioEnLigne({
  projectId,
  erreur,
  enregistre,
}: {
  projectId: string;
  erreur?: string;
  enregistre?: boolean;
}) {
  const id = projectId;
  const { supabase, projet, user } = await chargerProjetAModifier(id, "documents");

  const { data: fichiers } = await supabase
    .from("project_files")
    .select("id, kind, storage_path, original_name")
    .eq("project_id", id)
    .in("kind", ["scenario", "vignette", "moodboard"])
    .order("uploaded_at", { ascending: true })
    .returns<{ id: string; kind: string; storage_path: string; original_name: string | null }[]>();
  const scenario = (fichiers ?? []).filter((f) => f.kind === "scenario").at(-1) ?? null;
  const vignette = (fichiers ?? []).some((f) => f.kind === "vignette");
  // Ce qui manque à la fiche avant l'envoi (11/12, Sarah) : dit au-dessus du bouton, sans bloquer.
  const sansMoodboard = !(fichiers ?? []).some((f) => f.kind === "moodboard");
  const { count: nbPersonnages } = await supabase
    .from("characters")
    .select("id", { count: "exact", head: true })
    .eq("project_id", id);
  const sansPersonnages = (nbPersonnages ?? 0) === 0;

  // Le scénario se relit dans la page (22/11). Lien signé une heure.
  let lienScenario: string | null = null;
  if (scenario) {
    const { data: signe } = await (createAdminClient() ?? supabase).storage
      .from("scenarios")
      .createSignedUrl(scenario.storage_path, 60 * 60);
    lienScenario = lienPdfAuLieuDe(signe?.signedUrl, scenario.storage_path);
  }

  const [{ data: adherent }, { data: estAdmin }, { data: statutProjet }, { data: etatBrut }, { data: demandesPayees }, { data: enCoursLe }] =
    await Promise.all([
      supabase.rpc("a_une_adhesion_active", { p_profile_id: projet.owner_id }),
      supabase.rpc("is_admin"),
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
      supabase.rpc("lecture_demande_en_cours", { p_project_id: id }),
    ]);
  const rappelAdherent = adherent === true ? await phraseAdherent(supabase, projet.owner_id) : null;
  // L'avoir du dépôt précédent (09/12, Sarah ; 0388), comme sur le bloc
  // « Documents » : le prix affiché est celui qui sera demandé.
  const avoir =
    adherent === true && avoirOuvert(estAdmin === true) ? await avoirDisponible(supabase, projet.owner_id) : null;

  // Pendant la lecture, le scénario ne se change pas (11/11, 23/11) ; une
  // fois passé chez un lecteur, il ne se remontre plus à son auteur (23/11).
  const { data: enLecture } = await supabase.rpc("scenario_en_lecture", { p_project_id: id });
  const scenarioModifiable = enLecture !== true;
  const { data: scenarioDejaLu } = await supabase.rpc("scenario_deja_parti_en_lecture", { p_project_id: id });
  // L'administration non plus (10/12, Sarah) : la ligne montre ce que voit l'auteur.
  const scenarioVisible = scenarioModifiable && scenarioDejaLu !== true;
  // Une lecture en réserve (03/12) : déjà payée sur WFG 1.
  const { count: reserves } = await supabase
    .from("lectures_en_reserve")
    .select("id", { count: "exact", head: true })
    .eq("profile_id", projet.owner_id)
    .is("utilisee_le", null);
  const enReserve = (reserves ?? 0) > 0;
  const test = modeHelloAsso() === "sandbox";
  const peutPayer = !test || estAdmin === true || testeurPaiement(user?.id);
  const envoyeLe = (demandesPayees ?? [])[0]?.paid_at ?? null;
  const dejaEnvoye = !!enCoursLe;
  const etatLecture = ((etatBrut ?? []) as { etat: string }[])[0]?.etat ?? null;
  const dejaLu = etatLecture !== null || !["brouillon", "depose"].includes(statutProjet?.status ?? "");
  const nouvelleAnalyse = !dejaEnvoye && etatLecture === "disponible";
  const scenarioAEnvoyer = !!scenario && scenarioDejaLu !== true;

  const blocEnvoi =
    peutPayer && !dejaEnvoye && (!dejaLu || nouvelleAnalyse) ? (
      <div style={{ marginTop: 8 }}>
        {/* Plus de titre « Envoyer à la lecture » : le bouton le dit (04/12, Sarah). */}
        {dejaEnvoye ? null : (
          <>
            {rappelAdherent && <p style={{ marginBottom: 8 }}>{rappelAdherent}</p>}
            <p className={formStyles.hint}>
              {nouvelleAnalyse
                ? "Nouvelle lecture et analyse de ton scénario retravaillé"
                : "Lecture et analyse de ton scénario"}
              {enReserve
                ? "."
                : avoir
                  ? ` : ${euros((prixLectureCentimes(true) - avoir.amount_cents) / 100)} € avec ton avoir de ${euros(avoir.amount_cents / 100)} €. Le paiement passe par HelloAsso.`
                  : ` : ${adherent === true ? "50 €" : "60 €"}. Le paiement passe par HelloAsso.`}
            </p>
            {/* Le prix adhérent, dit aux non-adhérents (04/12, phrase validée par Sarah). */}
            {!enReserve && adherent !== true && (
              <p className={formStyles.hint}>
                50 € pour les adhérents (<Link href="/adhesion">adhésion</Link> : 7 € par mois pendant un an).
              </p>
            )}
            {/* Phrase de Sarah (11/12), en trois versions selon ce qui manque ; le bouton reste actif. */}
            {(sansMoodboard || sansPersonnages) && (
              <p className={formStyles.avertissement} style={{ marginTop: 12 }}>
                {sansMoodboard && sansPersonnages
                  ? "Il manque les photos à glisser dans le moodboard (une par une) ainsi que tes fiches personnages (avec photo)."
                  : sansMoodboard
                    ? "Il manque les photos à glisser dans le moodboard (une par une)."
                    : "Il manque tes fiches personnages (avec photo)."}{" "}
                C&apos;est dommage d&apos;envoyer ton projet à la lecture sans avoir complété l&apos;ensemble.
                C&apos;est un vrai « plus » pour les lecteurs.
              </p>
            )}
            {scenarioAEnvoyer && vignette ? (
              <div style={{ marginTop: 12 }}>
                {/* En rouge, et seulement une fois le scénario choisi (05/12, Sarah : « on se doute
                    que s'il n'y a pas de scénario choisi, rien ne peut être envoyé »). */}
                <button type="submit" name="envoyer" value="1" className={`${formStyles.submit} ${formStyles.submitRouge}`}>
                  Envoyer à la lecture
                </button>
              </div>
            ) : !scenarioAEnvoyer ? null : (
              <>
              {/* Le bouton reste là, barré, avec sa raison dessous (04/12, Sarah :
                  « il devrait être barré avec la raison »). */}
              <div style={{ marginTop: 12 }}>
                {/* Impossible d'envoyer : le même rouge, devenu rose clair (05/12, Sarah : « ta ligne
                    barrée ne se voit pas du tout »). */}
                <button type="button" disabled className={`${formStyles.submit} ${formStyles.submitRouge}`}>
                  Envoyer à la lecture
                </button>
              </div>
              <p className={formStyles.hint}>
                Enregistre d&apos;abord l&apos;image de présentation de ton projet pour l&apos;envoyer à la lecture.
              </p>
              </>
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
    <>
    <form className={formStyles.form} action={enregistrerDocuments} encType="multipart/form-data">
      <input type="hidden" name="project_id" value={id} />
      <input type="hidden" name="retour" value="mes-projets" />
      {erreur && <p className={formStyles.error}>{erreur}</p>}
      {/* Une fois le projet parti en lecture, le cadre vert le dit, avec la date,
          et reste là ; plus de ligne en bas (04/12, Sarah). */}
      {dejaEnvoye ? (
        <p className={profilStyles.ok}>
          Document envoyé à la lecture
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
        enregistre && <p className={profilStyles.ok}>Documents enregistrés.</p>
      )}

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
            style={{ width: "100%", height: "70vh", minHeight: 420, border: "1px solid #ccc", background: "#fff", marginBottom: 8 }}
          />
        </>
      )}
      {/* Le libellé du champ et, à côté, le « ? » qui dit quoi déposer (10-11/12, textes de Sarah).
          Le « ? » reste hors de la <label> : un clic dessus n'ouvre pas le choix du fichier. */}
      {scenarioModifiable && (
        <div className={formStyles.field}>
          <Explication
            repliee
            devant={
              scenario && scenarioVisible
                ? "Remplacer le scénario (PDF)"
                : "Scénario, traitement, prébible : 1 seul fichier PDF"
            }
          >
            <p className={formStyles.hint}>
              LM : traitement de 8 à 10 pages + note d&apos;intention (préférable mais pas obligatoire).
              <br />
              Série : prébible de 15 pages environ.
              <br />
              CM : scénario de court métrage
              <br />
              Le moodboard et les fiches personnages sont accessibles aux lecteurs. Pense à les
              enregistrer correctement sur ta fiche projet.
            </p>
          </Explication>
          <label style={{ display: "flex", flexDirection: "column", gap: 8 }}>
            {/* Le scénario s'enregistre dès qu'il est choisi (04/12, Sarah : « je n'ai
                pas besoin du bouton Enregistrer »). */}
            <ChampFichier
              name="scenario"
              accept="application/pdf"
              envoiAuto
              aria-label="Scénario, traitement, prébible : 1 seul fichier PDF"
            />
            <span className={formStyles.hint}>
              Confidentiel : seuls toi, les lecteurs qui en seront chargés et
              l&apos;équipe de la Maison des Scénaristes/WeFilmGood y auront accès.
            </span>
          </label>
        </div>
      )}
      {blocEnvoi}
    </form>
    {/* Pas de bouton « Prendre 1 soleil » ici (10/12, Sarah : « je ne pense pas qu'il faille
        gérer le ticket soleil ici » — à ce stade l'auteur prend la réduction ; les soleils
        de l'avoir se proposent ailleurs, avant un nouveau dépôt). L'avoir reste dans le prix. */}
    </>
  );
}
