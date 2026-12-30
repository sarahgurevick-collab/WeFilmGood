import { invitantsDe } from "@/lib/recommandations";
import LigneMetiers, { Coche } from "@/components/LigneMetiers";
import { archivesDuProfil } from "@/lib/archives-lecture";
import FicheArchivee from "@/components/FicheArchivee";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import Bandeau from "@/components/Bandeau";
import LogoComplet from "@/components/LogoComplet";
import ContactEnveloppe from "@/app/projet/[id]/ContactEnveloppe";
import projetsStyles from "@/app/galaxies/projets.module.css";
import EquipeCarte from "@/components/EquipeCarte";
import PersonnagesCarte from "@/components/PersonnagesCarte";
import { equipesDesCartes, lectureRestreinte } from "@/app/galaxies/equipe-carte";
import { SELECTION_PERSONNAGES, cheminsPortraits, personnagesDeLaCarte, type PersonnageBrut } from "@/app/galaxies/personnages-carte";
import PageShell from "@/components/PageShell";
import formStyles from "@/components/form.module.css";
import presentation from "@/app/projet/[id]/presentation.module.css";
import { prendreLaPlace } from "@/app/admin/profils/prise-de-place";
import ChampPhoto from "@/app/profil/identite/ChampPhoto";
import { urlOriginal } from "@/app/profil/identite/original";
import profilStyles from "@/app/profil/profil.module.css";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import ChangerAdresseMembre from "@/app/admin/membres/ChangerAdresseMembre";
import ChangerTelephoneMembre from "@/app/admin/membres/ChangerTelephoneMembre";
import styles from "./membre.module.css";
import { ouvrirProfilAvecSoleil } from "./soleil-actions";
import { GRAVITY, soleilsRestants } from "@/lib/gravity-textes";
import { photoNette } from "@/lib/photo";
import AffichePreferee from "@/components/AffichePreferee";
import { clientCartes, clientProfils } from "@/lib/supabase/admin";
import { accesAuxFiches } from "@/lib/acces-fiches";
import { comedypitchsDuComedien } from "@/lib/comedypitch";
import BlocComedyPitch from "@/app/projet/[id]/BlocComedyPitch";
import { musicpitchsDuCompositeur } from "@/lib/musicpitch";
import { PAYS } from "@/lib/pays";
import BlocMusicPitch from "@/app/projet/[id]/BlocMusicPitch";

type Membre = {
  id: string;
  full_name: string | null;
  display_name: string | null;
  biofilmo: string | null;
  societe: string | null;
  category: string | null;
  city: string | null;
  country: string | null;
  website: string | null;
  avatar_url: string | null;
  avatar_original_path: string | null;
  photo_x: number | null;
  photo_y: number | null;
};

/**
 * Le profil d'un autre membre.
 *
 * Réservé aux membres connectés, comme l'annuaire : les profils ne sont
 * pas publics. Le profil d'un lecteur n'est vu que de lui-même et de
 * l'administration : un auteur n'en connaît que le prénom, et ne doit pas
 * pouvoir le retrouver par ici.
 *
 * Comme dans la Galaxie de Talents (02/10, décision de Sarah) : pour un
 * autre membre, pas de nom, pas de site, pas de biographie (elle cite
 * souvent le nom), et la photo floutée dans l'image elle-même. Le membre lui-même et l'administration voient tout.
 */
export default async function ProfilMembrePage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ message?: string; erreur?: string; photo?: string; cadrage?: string }>;
}) {
  const { id } = await params;
  const { message, erreur, photo, cadrage } = await searchParams;
  const supabase = await createClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect(`/connexion?next=/membres/${id}`);

  const { data: membre } = await clientProfils(supabase)
    .from("profiles")
    .select("id, full_name, display_name, biofilmo, societe, category, city, country, website, avatar_url, avatar_original_path, photo_x, photo_y")
    .eq("id", id)
    .maybeSingle<Membre>();

  if (!membre) notFound();

  let masque = false;
  let estAdmin = false;
  let profilOuvert = false;
  if (membre.id !== user.id) {
    const [{ data: lecteur }, { data: isAdmin }] = await Promise.all([
      supabase
        .from("profile_roles")
        .select("role_slug")
        .eq("profile_id", membre.id)
        .eq("role_slug", "lecteur")
        .maybeSingle(),
      supabase.rpc("is_admin"),
    ]);
    if (lecteur && !isAdmin) notFound();
    // Un profil ouvert avec un soleil se montre en entier (16/11, 0285).
    const { data: ouvert } = isAdmin === true ? { data: false } : await supabase.rpc("profil_ouvert_par_soleil", { p_membre: membre.id });
    profilOuvert = ouvert === true;
    masque = isAdmin !== true && !profilOuvert;
    estAdmin = isAdmin === true;
  }

  // Pour l'administration (06/11, Sarah) : l'email et le téléphone du
  // membre, à corriger ici sans se mettre à sa place. Le téléphone est
  // celui du formulaire « Qui êtes-vous ? », sinon celui des coordonnées
  // de dépôt, comme dans l'écran des membres.
  let coordonnees: { email: string | null; telephone: string | null; telephone2: string | null } | null = null;
  // Le SIREN de sa société, repris de WFG 1 et contrôlé dans l'annuaire des
  // entreprises (14/11, Sarah) : pour l'administration seulement.
  let siren: { siren: string; etat: string | null; denomination: string | null; fermee_le: string | null } | null = null;
  // Les archives des fiches de lecture de la Maison qui le concernent
  // (27/11/2026, Sarah) : celles de ses projets et celles reliées à lui par
  // son nom quand le projet lu n'est pas sur le site. Administration seulement.
  const archives = estAdmin ? await archivesDuProfil(membre.id) : [];
  if (estAdmin) {
    const service = createAdminClient();
    if (service) {
      const [{ data: compte }, { data: prive }, { data: contact }, { data: societe }] = await Promise.all([
        service.auth.admin.getUserById(membre.id),
        service.from("profile_private_details").select("phone, phone_2").eq("profile_id", membre.id).maybeSingle(),
        service.from("profile_contact_info").select("phone").eq("profile_id", membre.id).maybeSingle(),
        service.from("societes_siren").select("siren, etat, denomination, fermee_le").eq("profile_id", membre.id).maybeSingle(),
      ]);
      siren = societe ?? null;
      const email = compte.user?.email ?? null;
      coordonnees = {
        email: email && email.endsWith("@sans-adresse.invalid") ? null : email,
        telephone: prive?.phone?.trim() || contact?.phone?.trim() || null,
        telephone2: prive?.phone_2?.trim() || null,
      };
    }
  }

  // Tous les projets de l'auteur (07/10, Sarah : un producteur doit voir tout
  // ce que l'auteur a en développement). Mêmes règles que les Galaxies :
  // projets visibles des membres, et pas d'image, pas de carte.
  const { data: projetsBruts } = await clientCartes(supabase)
    .from("projects")
    .select(`id, title, tagline, status, bandeau, genre:genres(label_fr), files:project_files(storage_path, kind), ${SELECTION_PERSONNAGES}`)
    .eq("owner_id", membre.id)
    .eq("is_public", true)
    .order("created_at", { ascending: false })
    .returns<
      {
        id: string;
        title: string;
        tagline: string | null;
        status: string;
        bandeau: string | null;
        genre: { label_fr: string } | null;
        files: { storage_path: string; kind: string }[];
        characters: PersonnageBrut[] | null;
      }[]
    >();
  const vignetteChemin = (p: { files: { storage_path: string; kind: string }[] }) =>
    p.files.find((f) => f.kind === "vignette")?.storage_path ?? null;
  const projets = (projetsBruts ?? []).filter((p) => vignetteChemin(p));
  // Sans adhésion, le titre ne part pas vers le navigateur (12/11).
  const accesFiches = await accesAuxFiches(supabase, user.id);
  for (const p of projets) if (!accesFiches.voitLeTitre(p.id)) p.title = "";
  const { data: signes } = projets.length
    ? await supabase.storage
        .from("project-media")
        .createSignedUrls(
          projets.flatMap((p) => [vignetteChemin(p) as string, ...cheminsPortraits(p.characters)]),
          60 * 60,
        )
    : { data: [] };
  const urlDe = new Map((signes ?? []).map((s) => [s.path, s.signedUrl]));
  // Les talents déjà rattachés et les personnages, sous chaque projet (19/10,
  // Sarah : un producteur choisit avant de dépenser un crédit).
  const equipes = await equipesDesCartes(supabase, projets.map((p) => p.id), await lectureRestreinte(supabase, user.id));

  // L'enveloppe (10/10, Sarah) : on écrit à un talent depuis son profil, sans
  // passer par un projet ; le message porte un objet. Comme sur la fiche d'un
  // projet : barrée sans adhésion, barrée si sa messagerie est fermée, libre
  // pour l'administration. Un cinéphile ou un lecteur n'a pas d'enveloppe.
  const peutEcrire = membre.id !== user.id;
  let adherent = false;
  let indisponible: string | undefined;
  // Messagerie fermée du talent : à dire aussi avant la dépense d'un soleil.
  let messagerieFermee = false;
  if (peutEcrire) {
    const [{ data: a }, { data: fermee }] = await Promise.all([
      supabase.rpc("a_une_adhesion_active", { p_profile_id: user.id }),
      supabase.rpc("messagerie_fermee", { uid: membre.id }),
    ]);
    adherent = a === true;
    messagerieFermee = fermee === true;
    if (fermee === true && (adherent || estAdmin)) {
      indisponible = `${(await clientProfils(supabase).from("profiles").select("first_name").eq("id", membre.id).maybeSingle<{ first_name: string | null }>()).data?.first_name ?? "Ce talent"} est indisponible.`;
    }
  }
  // Profil masqué : l'ouvrir avec un soleil (16/11, Sarah : contacter un
  // talent sans passer par un projet, « Oui, 1 soleil »).
  let soleil: React.ReactNode = null;
  if (masque && peutEcrire) {
    const [{ data: jour }, { data: pack }] = await Promise.all([
      adherent ? supabase.rpc("gravity_du_jour_disponible") : Promise.resolve({ data: false }),
      supabase.rpc("soleils_pack_restants"),
    ]);
    const restePack = typeof pack === "number" ? pack : 0;
    // Talent en OFF (11/12, Sarah : « Retire le bouton soleil quand le talent
    // est indisponible ») : la mention seule, sans le prénom puisque le profil
    // est fermé, et pas de bouton — on ne dépense pas un soleil pour rien.
    soleil = messagerieFermee ? (
      <p className={formStyles.hint} style={{ marginTop: 16 }}>Ce talent est indisponible.</p>
    ) :
      jour === true || restePack > 0 ? (
        <div style={{ marginTop: 16 }}>
          <form action={ouvrirProfilAvecSoleil}>
            <input type="hidden" name="membre" value={membre.id} />
            <button type="submit" className={formStyles.submit}>
              {jour === true ? GRAVITY.boutonProfil : GRAVITY.boutonProfilPack}
            </button>
          </form>
          <p className={formStyles.hint}>
            {GRAVITY.profilCeQuiSOuvre}
            {jour !== true && ` ${soleilsRestants(restePack)}`}
          </p>
        </div>
      ) : (
        <p className={formStyles.hint} style={{ marginTop: 16 }}>
          {adherent ? GRAVITY.dejaUtilise : GRAVITY.profilSansSoleil}{" "}
          <Link href="/adhesion#pack-soleils">{adherent ? GRAVITY.packAdherent : "Pack Soleils"}</Link>
        </p>
      );
  }
  // Profil fermé : pas d'enveloppe, c'est le soleil qui ouvre le contact (16/11).
  const enveloppe = peutEcrire && !masque ? (
    <div style={{ marginTop: 16 }}>
      {message === "envoye" && <p className={formStyles.hint}>Message envoyé.</p>}
      <ContactEnveloppe
        href={`/mes-messages/nouveau?membre=${membre.id}`}
        adhesionRequise={!estAdmin && !adherent && !profilOuvert}
        indisponible={indisponible}
      />
    </div>
  ) : null;

  // Le site donné dans « Ton parcours » par un producteur ou un autre talent
  // (08/12, Sarah : « Oui, l'afficher »). Il est rangé avec les réseaux, que
  // seule l'administration lit : on le sort ici pour qui voit la fiche en
  // entier. La référence de « Je suis… » porte son nom quand c'est une page
  // IMDb ou Unifrance ; sinon c'est « Son site », montré seulement s'il n'y
  // en a pas déjà un.
  let sitePro: string | null = null;
  // La page IMDb qu'un auteur a donnée dans « Ton parcours » (08/12).
  let imdbAuteur: string | null = null;
  if (!masque && membre.category === "auteur") {
    const lecture = createAdminClient();
    if (lecture) {
      const { data: lien } = await lecture
        .from("profile_social_links")
        .select("url")
        .eq("profile_id", membre.id)
        .eq("network", "imdb")
        .maybeSingle();
      imdbAuteur = (lien?.url as string | undefined)?.trim() || null;
    }
  }
  if (!masque && (membre.category === "producteur" || membre.category === "talent")) {
    const lecture = createAdminClient();
    if (lecture) {
      const { data: lien } = await lecture
        .from("profile_social_links")
        .select("url")
        .eq("profile_id", membre.id)
        .eq("network", "site")
        .maybeSingle();
      sitePro = (lien?.url as string | undefined)?.trim() || null;
    }
  }
  const nomReference =
    membre.category === "auteur" || !membre.website
      ? null
      : /imdb\.com/i.test(membre.website)
        ? "IMDb"
        : /unifrance\.org/i.test(membre.website)
          ? "Unifrance"
          : null;

  const nom = masque ? "Membre" : (membre.display_name ?? membre.full_name ?? "Membre");

  // Le chapeau, comme celui de « Mon profil » (06/12/2026, Sarah : l'œil
  // ouvrait l'ancien format) : catégorie et métiers, puis le lieu. Les
  // métiers paraissent aussi sur une fiche fermée, comme sous les cartes des
  // Galaxies ; le lieu et la société seulement quand on voit le nom.
  const [{ data: slugs }, { data: roles }] = await Promise.all([
    supabase.rpc("metiers_du_membre", { uid: membre.id }),
    supabase.from("roles").select("slug, label_fr"),
  ]);
  const libelles = new Map(((roles ?? []) as { slug: string; label_fr: string }[]).map((r) => [r.slug, r.label_fr]));
  const metiers = ((slugs as string[] | null) ?? [])
    .filter((m) => m !== "lecteur")
    .map((m) => libelles.get(m));
  const cinefan = membre.category === "cinephile";
  // « Invité par Prénom » (25/12, Sarah : la recommandation doit se voir).
  const invitePar = (await invitantsDe([membre.id])).get(membre.id);
  const { data: filmsPreferesBruts } = cinefan
    ? await supabase.from("profil_films_preferes").select("id, titre, film_id").eq("profile_id", membre.id).order("created_at", { ascending: true })
    : { data: [] };
  const filmsPreferes = (filmsPreferesBruts ?? []) as { id: string; titre: string; film_id: number | null }[];
  const categorie = { auteur: "Auteur", producteur: "Producteur", talent: "Autre talent", cinephile: "CinéFan" }[membre.category ?? ""] ?? null;
  // « Producteur · Distributeur, Producteur » : le métier qui redit la
  // catégorie n'est pas répété (06/12).
  // Les métiers validés par l'équipe : une coche verte devant (22/12, Sarah).
  const { data: valides } = await supabase.rpc("metiers_certifies", { p_ids: [membre.id] });
  const certifies = ((valides ?? []) as { libelles: string[] }[])[0]?.libelles ?? [];
  // Le producteur validé : la coche va sur sa catégorie, qui dit son métier.
  const categorieCertifiee = !!categorie && certifies.includes(categorie);
  // L'activité, pas la personne (08/12, Sarah) : « Réalisation ». Le métier
  // certifié passe en tête, pour ne pas tomber après les trois premiers.
  const aMontrer = metiers.filter((m): m is string => !!m && m !== categorie);
  const metiersAffiches = [...aMontrer.filter((m) => certifies.includes(m)), ...aMontrer.filter((m) => !certifies.includes(m))].slice(0, 3);
  const pays = PAYS.find((x) => x.code === membre.country?.toUpperCase())?.nom ?? membre.country ?? "";
  const ville = membre.city?.trim() ?? "";
  // La ville et le pays d'un talent ne sont vus que de l'administration ;
  // ceux d'un producteur restent visibles (10/12, Sarah : « on cache la
  // ville, pour les talents », « aussi le pays »).
  const lieuVisible = estAdmin || membre.category === "producteur";
  const lieu = masque || !lieuVisible ? "" : [ville.charAt(0).toUpperCase() + ville.slice(1), pays.trim()].filter(Boolean).join(", ");
  // Les langues parlées, sous la ville (23/12/2026, Sarah : « comment un
  // talent peut savoir si tel autre parle anglais »), écrites comme sous le
  // métier dans l'équipe d'un projet. Rien si aucune n'est cochée.
  let langues = "";
  if (!masque) {
    const { data: languesBrut } = await supabase
      .from("profile_languages")
      .select("langue:languages(label_fr, position)")
      .eq("profile_id", membre.id);
    langues = ((languesBrut ?? []) as unknown as { langue: { label_fr: string; position: number } | null }[])
      .flatMap((l) => (l.langue ? [l.langue] : []))
      .sort((x, y) => x.position - y.position)
      .map((l, i) => (i === 0 ? l.label_fr : l.label_fr.toLowerCase()))
      .join(", ");
  }
  // Les ComedyPitchs du comédien (Sarah, 12/11 : « aussi sur le profil du
  // comédien »). Tant que les profils sont masqués aux autres membres (nom
  // caché, photo floutée), ils ne paraissent que pour lui et l'administration.
  // Fermés aux CinéFans (30/12/2026, Sarah : « on garde fermé aux cinéfans ») :
  // un CinéFan qui regarde la fiche d'un autre n'y voit ni vidéo ni musique.
  const { data: quiRegarde } =
    estAdmin || membre.id === user.id
      ? { data: null }
      : await supabase.from("profiles").select("category").eq("id", user.id).maybeSingle<{ category: string | null }>();
  const pitchsFermes = masque || quiRegarde?.category === "cinephile";
  const comedypitchs = pitchsFermes ? [] : await comedypitchsDuComedien(membre.id, user.id);
  // Pareil pour les MusicPitchs du compositeur (« MusicPitch sur le profil du compositeur : confirmé », 12/11).
  const musicpitchs = pitchsFermes ? [] : await musicpitchsDuCompositeur(membre.id, user.id);

  return (
    // Fond noir (06/12, Sarah : « Un essai sur fond noir », « Oui, en noir »).
    <PageShell connecte>
      <section className={styles.chapeau} aria-label="Profil du membre">
        <p className={styles.surtitre}>Membre</p>
        {/* La photo, ronde comme le logo. Sans photo, l'initiale. L'administration
            la pose, la recadre ou la retire ici même (05/11, Sarah). */}
        {estAdmin ? (
          <div className={styles.photoAdmin}>
            {photo && <p className={profilStyles.ok}>Photo enregistrée.</p>}
            {cadrage && <p className={profilStyles.ok}>Cadrage enregistré.</p>}
            {erreur && <p className={formStyles.error}>{erreur}</p>}
            <ChampPhoto
              membre={membre.id}
              photo={photoNette(membre.avatar_url)}
              original={urlOriginal(supabase, membre.avatar_original_path)}
              x={membre.photo_x ?? 50}
              y={membre.photo_y ?? 20}
              initiale={nom.trim().charAt(0).toUpperCase()}
            />
          </div>
        ) : (
          <div
            className={styles.photo}
            aria-hidden="true"
            // Le CinéFan sans photo : son initiale dans un rond rouge (09/12, Sarah).
            style={cinefan && !membre.avatar_url && !masque ? { background: "#DA2C25", color: "#fff", borderColor: "#DA2C25" } : undefined}
          >
            {membre.avatar_url ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={masque ? `/api/talents/photo?id=${membre.id}` : (photoNette(membre.avatar_url) ?? undefined)} alt="" />
            ) : (
              !masque && <span>{nom.trim().charAt(0).toUpperCase()}</span>
            )}
          </div>
        )}
        <h1 className={styles.nom}>{nom}</h1>
        {(categorie || metiersAffiches.length > 0) && (
          <p className={styles.info}>
            {categorieCertifiee && <Coche />}
            {categorie}
            {categorie && metiersAffiches.length > 0 && " · "}
            <LigneMetiers metiers={metiersAffiches} certifies={certifies} />
          </p>
        )}
        {lieu && <p className={styles.info}>{lieu}</p>}
        {langues && <p className={styles.info}>{langues}</p>}
        {invitePar && !masque && <p className={styles.info}>Invité par {invitePar}</p>}
        {/* La société du producteur (14/11, Sarah). */}
        {membre.societe && !masque && <p className={styles.societe}>{membre.societe}</p>}
        {soleil}
        {enveloppe}

        {/* Les 3 films préférés du CinéFan (09/12, Sarah ; 0396), à la place
            de la biographie qu'il n'a pas. */}
        {cinefan && !masque && filmsPreferes.length > 0 && (
          <div style={{ margin: "20px 0 8px", width: "100%", maxWidth: 380 }}>
            <p className={styles.info} style={{ marginBottom: 10 }}>Ses 3 films préférés</p>
            <div style={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: 12 }}>
              {filmsPreferes.map((f) => (
                <AffichePreferee key={f.id} id={f.id} titre={f.titre} avecAffiche={f.film_id != null} sombre />
              ))}
            </div>
          </div>
        )}

        {/* La biographie et le site, dans le même cadre que le chapeau. */}
        {!masque && !cinefan && (
          <div className={styles.bio}>
            {membre.biofilmo ? (
              <p className={styles.bioTexte}>{membre.biofilmo.trim()}</p>
            ) : (
              <p className={formStyles.hint}>Ce membre n&apos;a pas encore rédigé sa biographie.</p>
            )}
            {sitePro && (
              <p className={formStyles.linkRow}>
                <a href={sitePro} target="_blank" rel="noopener noreferrer">
                  Son site
                </a>
              </p>
            )}
            {imdbAuteur && (
              <p className={formStyles.linkRow}>
                <a href={imdbAuteur} target="_blank" rel="noopener noreferrer">
                  IMDb
                </a>
              </p>
            )}
            {membre.website && (nomReference || !sitePro) && (
              <p className={formStyles.linkRow}>
                <a href={membre.website} target="_blank" rel="noopener noreferrer">
                  {nomReference ?? "Son site"}
                </a>
              </p>
            )}
          </div>
        )}
      </section>

      {/* Accès rapide de l'administration (05/11, Sarah) : se mettre à la
          place du talent sans passer par l'écran des membres, long à
          ouvrir ; on arrive sur son profil (07/12 : la page unique, plus l'ancienne
          page « Qui es-tu ? »). */}
      {estAdmin && (
        <div className={presentation.barreAdmin}>
          <span>Admin :</span>
          <form action={prendreLaPlace}>
            <input type="hidden" name="profile_id" value={membre.id} />
            <input type="hidden" name="retour" value="/profil" />
            <button type="submit">Se mettre à sa place</button>
          </form>
          {coordonnees && (
            <>
              <ChangerAdresseMembre profileId={membre.id} email={coordonnees.email} />
              <ChangerTelephoneMembre profileId={membre.id} telephone={coordonnees.telephone} />
              <ChangerTelephoneMembre profileId={membre.id} telephone={coordonnees.telephone2} second />
            </>
          )}
          {siren && (
            <span>
              SIREN {siren.siren.replace(/(\d{3})(?=\d)/g, "$1 ")}
              {siren.denomination ? ` (${siren.denomination})` : ""} :{" "}
              {siren.etat === "active"
                ? "société en activité"
                : siren.etat === "fermee"
                  ? `société fermée${siren.fermee_le ? ` le ${new Date(siren.fermee_le).toLocaleDateString("fr-FR")}` : ""}`
                  : siren.etat === "introuvable"
                    ? "numéro introuvable"
                    : "pas encore contrôlé"}
            </span>
          )}
        </div>
      )}

      {archives.length > 0 && (
        <details style={{ marginTop: 16 }}>
          <summary style={{ cursor: "pointer" }}>
            Admin : {archives.length} archive{archives.length > 1 ? "s" : ""} de lecture (
            {[...new Set(archives.map((a) => a.appel).filter(Boolean))].join(", ")})
          </summary>
          {archives.map((a) => (
            <FicheArchivee key={a.id} f={a} projet={a.projet} />
          ))}
        </details>
      )}

      {comedypitchs.length > 0 && (
        <>
          <h2 style={{ marginTop: 40 }}>ComedyPitch</h2>
          <div style={{ display: "grid", gap: 8, gridTemplateColumns: "repeat(auto-fill, minmax(280px, 1fr))" }}>
            {comedypitchs.map((v) => (
              <div key={v.id}>
                <p className={formStyles.hint} style={{ margin: "12px 0 -10px" }}>
                  {v.personnage}
                </p>
                <BlocComedyPitch
                  comedypitch={{
                    attend: false,
                    deposer: null,
                    videos: [{ id: v.id, prenom: v.prenom, vimeoId: v.vimeoId, etoiles: v.etoiles, donnee: v.donnee, peutEtoiler: v.comedienId !== user.id }],
                  }}
                />
              </div>
            ))}
          </div>
        </>
      )}

      {musicpitchs.length > 0 && (
        <>
          <h2 style={{ marginTop: 40 }}>MusicPitch</h2>
          <div style={{ maxWidth: 620 }}>
            <BlocMusicPitch
              sons={musicpitchs.map((m) => ({ id: m.id, prenom: m.prenom, url: m.url, photo: photoNette(m.avatar), duree: m.duree, etoiles: m.etoiles, donnee: m.donnee, peutEtoiler: m.compositeurId !== user.id, projet: m.projet }))}
              deposer={null}
            />
          </div>
        </>
      )}

      {projets.length > 0 && (
        <>
          <h2 style={{ marginTop: 40, textAlign: "center" }}>
            {projets.length > 1 ? `Ses ${projets.length} projets` : "Son projet"}
          </h2>
          <ul className={`${projetsStyles.grille} ${styles.projets}`} style={{ marginTop: 16 }}>
            {projets.map((p) => {
              const vignette = urlDe.get(vignetteChemin(p) as string);
              return (
                <li key={p.id}>
                  <Link href={`/projet/${p.id}`} className={`${projetsStyles.carte} ${projetsStyles.eau}`}>
                    <div className={projetsStyles.vignette}>
                      <Bandeau valeur={p.bandeau} />
                      {vignette && (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img src={vignette} alt="" loading="lazy" />
                      )}
                    </div>
                    <div className={projetsStyles.legende}>
                      <strong>
                        {p.title}
                        {p.status === "labellise" && (
                          <span className={projetsStyles.label} title="Projet labellisé WeFilmGood">
                            <LogoComplet hauteur={22} />
                          </span>
                        )}
                      </strong>
                      {p.genre?.label_fr && <span className={projetsStyles.genre}>{p.genre.label_fr}</span>}
                      {p.tagline && <p className={projetsStyles.logline}>{p.tagline}</p>}
                    </div>
                  </Link>
                  <EquipeCarte projetId={p.id} equipe={equipes.get(p.id)} />
                  <PersonnagesCarte projetId={p.id} personnages={personnagesDeLaCarte(p.characters, urlDe)} />
                </li>
              );
            })}
          </ul>
        </>
      )}
    </PageShell>
  );
}
