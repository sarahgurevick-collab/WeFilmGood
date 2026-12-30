import Link from "next/link";
import formStyles from "@/components/form.module.css";
import BandeauEnregistre from "@/components/BandeauEnregistre";
import { redirect } from "next/navigation";
import AvatarMembre from "@/components/AvatarMembre";
import PageShell from "@/components/PageShell";
import { resultatCineMatch } from "@/lib/cinematch";
import { lettreDuMetier } from "@/lib/lettre-metier";
import { createClient } from "@/lib/supabase/server";
import { calculerCompletion } from "./completion";
import { questionsDuTambour } from "./cinevibe/QuestionnaireCineMatch";
import ChampPhoto from "./identite/ChampPhoto";
import { urlOriginal } from "./identite/original";
import { METIERS_TOUS } from "./metiers";
import ProfilEnLigne from "./ProfilEnLigne";
import { prenomEtNomProposes } from "@/lib/noms";
import p from "./profil-en-ligne.module.css";
import styles from "./profil.module.css";
import { photoNette } from "@/lib/photo";
import { SITE } from "@/lib/adresse-du-site";
import { codeDInvitation, LIEN_INVITATION_POUR_TOUS } from "@/lib/recommandations";
import PartageProjet from "../projet/[id]/PartageProjet";

const majuscule = (t: string) => t.charAt(0).toUpperCase() + t.slice(1);

/**
 * « Mon profil » sur une seule page (06/12/2026, Sarah : « plus simple et
 * surtout mieux sur téléphone », le modèle de « Mes projets »). En haut, la
 * jauge et ce qui manque ; puis le chapeau (photo, nom) et les lignes qui se déroulent. Les anciennes
 * pages des blocs (/profil/identite, /profil/parcours, /profil/cinevibe)
 * existent toujours.
 */
export default async function ProfilPage({
  searchParams,
}: {
  searchParams: Promise<{ enregistre?: string; bienvenue?: string; ligne?: string; photo?: string; cadrage?: string; erreur?: string; je?: string }>;
}) {
  const { enregistre, bienvenue, ligne, photo, cadrage, erreur, je } = await searchParams;

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/connexion?next=/profil");

  const [
    { pourcent, manquants, fait, profil },
    { data: fiche },
    { data: prive },
    { data: liens },
    { data: metiers },
    { data: libelles },
    { data: langues },
    { data: toutesLangues },
    questions,
  ] = await Promise.all([
    calculerCompletion(supabase, user.id),
    supabase
      .from("profiles")
      .select(
        "first_name, last_name, full_name, category, validation_status, website, biofilmo, societe, agent_name, agent_reponse, site_reponse, reseaux_reponse, city, country, avatar_url, avatar_original_path, photo_x, photo_y, personality_answers, annee_naissance, tranche_age, metier_principal",
      )
      .eq("id", user.id)
      .maybeSingle(),
    supabase.from("profile_private_details").select("phone").eq("profile_id", user.id).maybeSingle(),
    supabase.from("profile_social_links").select("network, url").eq("profile_id", user.id),
    // Les métiers du membre : ceux cochés ici, sinon ceux repris de WFG 1 (11/10).
    supabase.rpc("metiers_du_membre", { uid: user.id }),
    supabase.from("roles").select("slug, label_fr").in("slug", METIERS_TOUS),
    supabase.from("profile_languages").select("language_code").eq("profile_id", user.id),
    supabase.from("languages").select("code, label_fr").order("position"),
    questionsDuTambour(supabase, user.id),
  ]);

  // Le match du jour (21/10, Sarah) : dans le chapeau, avec un lien vers CinéVibe.
  const cinematch = await resultatCineMatch(supabase, user.id);

  const prenom = profil?.first_name ?? profil?.full_name?.split(" ")[0] ?? null;
  const noms = prenomEtNomProposes(fiche);

  // Une réplique du portrait chinois, la première à laquelle on a répondu.
  const reponses = (fiche?.personality_answers ?? {}) as Record<string, string>;
  const question = questions.find((q) => reponses[q.key]);
  // Une réponse libre s'affiche avec son libellé (« L'Incompris »), jamais
  // sous sa forme de comparaison (« incompris ») — 21/10, Sarah.
  const replique = question
    ? {
        question: question.label,
        // texteLibre porte déjà le libellé posé (questionsDuTambour).
        reponse:
          question.texteLibre ||
          (question.options.find((o) => o.slug === reponses[question.key])?.label ?? reponses[question.key]),
      }
    : null;

  const libellesMetiers = Object.fromEntries(((libelles ?? []) as { slug: string; label_fr: string }[]).map((r) => [r.slug, r.label_fr]));

  // Les 3 films préférés du CinéFan (09/12 ; 0396).
  const { data: filmsPreferesBruts } =
    fiche?.category === "cinephile"
      ? await supabase
          .from("profil_films_preferes")
          .select("id, titre, film_id")
          .eq("profile_id", user.id)
          .order("created_at", { ascending: true })
      : { data: [] };
  const filmsPreferes = (filmsPreferesBruts ?? []) as { id: string; titre: string; film_id: number | null }[];

  // Le lien personnel d'invitation (0505).
  const { data: administre } = LIEN_INVITATION_POUR_TOUS ? { data: true } : await supabase.rpc("is_admin");
  const codeInvitation = administre === true ? await codeDInvitation(user.id) : null;
  const lienInvitation = codeInvitation ? `${SITE}/i/${codeInvitation}` : null;

  return (
    // Fond blanc, comme « Mes projets » (04/12, Sarah : « en blanc on le voit mieux »).
    <PageShell nav="profil" connecte theme="clair" barreSombre>
      {enregistre && <BandeauEnregistre />}

      {bienvenue && <p className={styles.surtitre}>Étape 2 sur 2</p>}
      <h1 className={styles.titre}>
        {/* « Bienvenue Prénom » est revenu dans la barre, à côté du logo
            (02/12, Sarah) : la page reprend son titre. */}
        {bienvenue ? `Bienvenue${prenom ? ` ${prenom}` : ""}, ton compte est activé.` : "Mon profil"}
      </h1>

      {/* Le remplissage, sous le titre, comme sur « Mes projets » : un talent
          ne voit pas cette jauge, elle n'est donc pas dans le chapeau. */}
      <div className={p.remplissage}>
        <p>
          Profil complété <strong>{pourcent} %</strong>
        </p>
        <div className={styles.jauge} aria-hidden="true">
          <span style={{ width: `${pourcent}%` }} />
        </div>
      </div>
      {manquants.length > 0 && <p className={p.manque}>Il manque : {manquants.join(", ")}</p>}

      {photo && <p className={styles.ok}>Photo enregistrée.</p>}
      {cadrage && <p className={styles.ok}>Cadrage enregistré.</p>}
      {erreur && <p className={formStyles.error}>{erreur}</p>}

      {/* Une clé par membre : sans elle, en prenant la place d'un membre, l'écran
          gardait les cases de la page ouverte juste avant (23/12/2026 : le nom
          et la ville de Sarah affichés sur la fiche d'un autre, puis enregistrés). */}
      <ProfilEnLigne
        key={user.id}
        donnees={{
          films_preferes: filmsPreferes,
          id: user.id,
          email: user.email ?? "",
          first_name: noms.prenom,
          last_name: noms.nom,
          category: fiche?.category ?? null,
          validation_status: fiche?.validation_status ?? null,
          website: fiche?.website ?? null,
          biofilmo: fiche?.biofilmo ?? null,
          societe: fiche?.societe ?? null,
          agent_name: fiche?.agent_name ?? null,
          agent_reponse: fiche?.agent_reponse ?? null,
          site_reponse: fiche?.site_reponse ?? null,
          reseaux_reponse: fiche?.reseaux_reponse ?? null,
          city: fiche?.city ? majuscule(fiche.city) : null,
          country: fiche?.country ?? null,
          telephone: prive?.phone ?? null,
          linkedin: (liens ?? []).find((l) => l.network === "linkedin")?.url ?? null,
          site_pro: (liens ?? []).find((l) => l.network === "site")?.url ?? null,
          imdb: (liens ?? []).find((l) => l.network === "imdb")?.url ?? null,
          metiers: ((metiers as string[] | null) ?? []).filter((m) => METIERS_TOUS.includes(m)),
          langues: (langues ?? []).map((l) => l.language_code as string),
          annee_naissance: fiche?.annee_naissance ?? null,
          tranche_age: fiche?.tranche_age ?? null,
          metier_principal: fiche?.metier_principal ?? null,
        }}
        libellesMetiers={libellesMetiers}
        toutesLangues={(toutesLangues ?? []).map((l) => ({ code: l.code as string, label: l.label_fr as string }))}
        questions={questions}
        nbReponses={Object.keys(reponses).length}
        rempli={{ identite: fait.identite, parcours: fait.parcours }}
        ligneOuverte={ligne ?? null}
        choixPropose={!fiche?.category && (je === "producteur" || je === "talent") ? je : null}
        photo={
          <ChampPhoto
            photo={photoNette(fiche?.avatar_url)}
            original={urlOriginal(supabase, fiche?.avatar_original_path)}
            x={fiche?.photo_x ?? 50}
            y={fiche?.photo_y ?? 20}
            initiale={(noms.prenom || profil?.full_name || "?").trim().charAt(0).toUpperCase()}
            retour="/profil"
          />
        }
        replique={
          replique ? (
            <p className={styles.replique}>
              {replique.question} <em>{replique.reponse}</em>
            </p>
          ) : null
        }
        // Le lien personnel (25/12, Sarah : « comment voir qui recommande
        // qui ») : qui s'inscrit par ce lien garde « Invité par Prénom ».
        // Dans le cadre du haut depuis le 30/12 (Sarah : « tout en bas n'est
        // pas visible ») ; avant : étiquette profil-avant-lien-invitation-en-haut.
        invitation={
          lienInvitation ? (
            <div className={styles.invitation}>
              <p className={styles.surtitre}>Ton lien d&apos;invitation</p>
              {/* Phrase de moi, à la demande de Sarah (26/12 : « Pour l'instant
                  met une phrase à toi »), en attendant la sienne. */}
              <p className={styles.noteInvitation}>
                Envoie ce lien aux personnes que tu veux inviter sur WeFilmGood. Celles qui s&apos;inscrivent avec lui
                gardent la mention « Invité par » suivie de ton prénom.
              </p>
              <PartageProjet url={lienInvitation} clair />
            </div>
          ) : null
        }
        matchDuJour={
          cinematch.match ? (
            <Link href="/cinevibe" className={styles.matchDuJour}>
              <AvatarMembre
                src={cinematch.photo}
                lettre={lettreDuMetier(cinematch.match.metier)}
                taille={36}
              />
              <span>
                Ton match CinéVibe : <strong>{cinematch.match.pourcentage} %</strong>
                {cinematch.nom
                  ? ` · ${cinematch.nom}`
                  : [cinematch.match.metier, cinematch.match.pays].filter(Boolean).length > 0
                    ? ` · ${[cinematch.match.metier, cinematch.match.pays].filter(Boolean).join(" · ")}`
                    : ""}
              </span>
            </Link>
          ) : null
        }
      />

      {/* Se déconnecter et quitter la plateforme sont rangés à part : on
          reste connecté avec le lien magique, un gros bouton faisait
          cliquer par réflexe. */}
      <p className={styles.reglages}>
        <Link href="/profil/parametres">Paramètres du profil</Link>
      </p>
    </PageShell>
  );
}
