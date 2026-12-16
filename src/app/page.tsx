import Link from "next/link";
import { PRESSE } from "@/data/association";
import { PARTENAIRES } from "@/data/partenaires";
import BarreNav from "@/components/BarreNav";
import AnneauChiffres from "@/components/AnneauChiffres";
import CouloirAffiches, { type FilmCouloir } from "@/components/CouloirAffiches";
import CielEtoile from "@/components/CielEtoile";
import EnTeteAnime from "@/components/EnTeteAnime";
import { portraitDuMembre } from "@/lib/portrait-membre";
import GalaxieAccueil from "@/components/GalaxieAccueil";
import RechercheAccueil from "@/components/RechercheAccueil";
import HashSession from "@/components/HashSession";
import NuageAccueil from "@/components/NuageAccueil";
import SpherePhotos, { type PhotoSphereItem } from "@/components/SpherePhotos";
import { SOUTIENS_CINEASTES } from "@/data/soutiensCineastes";
import { SUCCESS_STORIES_BLOG } from "@/data/successStoriesBlog";
import { chiffresAccueil, nombreMotsCles, nombreThemes } from "@/lib/chiffres-accueil";
import { chargerProjetOrbite } from "@/lib/orbite";
import { nomDuPays } from "@/lib/pays";
import { createClient } from "@/lib/supabase/server";
import CaseEmailAvion from "@/components/CaseEmailAvion";
import formStyles from "@/components/form.module.css";
import styles from "./page.module.css";
import { photoNette } from "@/lib/photo";

// Le couloir du Wall of Fame : l'affiche quand on l'a, sinon l'image. Le
// titre, l'auteur et le palmarès servent à la fiche ouverte au clic.
const FILMS_SUCCES: FilmCouloir[] = SUCCESS_STORIES_BLOG.flatMap((s) => {
  const src = s.affiche ?? s.image;
  return src ? [{ src, titre: s.titre, auteur: s.auteur, palmares: s.palmares ?? null }] : [];
});


export default async function Home() {
  const supabase = await createClient();

  const [{ data: auth }, projetOrbite, { data: temoignages }, chiffres, motsCles, themes] = await Promise.all([
    supabase.auth.getUser(),
    chargerProjetOrbite(),
    // Les témoignages publics (vue temoignages_publics, migration 0023),
    // lisibles sans compte : la sphère des « 10 ans » sous la galaxie.
    supabase
      .from("temoignages_publics")
      .select("id, avatar_url, testimonial")
      .returns<{ id: string; avatar_url: string | null; testimonial: string | null }[]>(),
    chiffresAccueil(),
    nombreMotsCles(),
    nombreThemes(),
  ]);
  const photosMembres: PhotoSphereItem[] = (temoignages ?? []).map((t) => ({
    id: t.id,
    src: photoNette(t.avatar_url),
    // Témoignages anonymes (04/11, Sarah) : la photo reste, le nom ne quitte plus le serveur.
    alt: "Membre WeFilmGood",
    description: t.testimonial ?? undefined,
  }));
  // Les cinéastes qui soutiennent WFG (13/11, Sarah) : les huit messages de
  // l'accueil de WFG 1 rejoignent la sphère, signés, répartis parmi les
  // témoignages des membres.
  const photosTemoignages: PhotoSphereItem[] = [...photosMembres];
  const pas = Math.max(1, Math.floor(photosMembres.length / SOUTIENS_CINEASTES.length));
  SOUTIENS_CINEASTES.forEach((s, i) => {
    photosTemoignages.splice(Math.min(i * (pas + 1), photosTemoignages.length), 0, {
      id: s.id,
      src: s.image,
      alt: s.nom,
      titre: s.nom,
      credits: s.credits,
      description: s.citation,
    });
  });

  // « Sur la même planète » n'est pas dans le Menu de l'accueil (01/12,
  // Sarah : « comme une surprise ») : on le découvre une fois dans la
  // plateforme, dans le Menu de la barre noire (MenuBarre).

  // Déjà connecté, le bonhomme mène où mène une connexion (02/12, Sarah) :
  // les Galaxies, ou les fiches à valider pour l'administration.
  const { data: estAdmin } = auth?.user ? await supabase.rpc("is_admin") : { data: false };
  // Son portrait à la place du bonhomme (07/12, Sarah : « Oui, mets ma photo »).
  const portrait = auth?.user ? await portraitDuMembre(supabase, auth.user.id) : null;

  return (
    <>
      <HashSession />
      <EnTeteAnime connecte={!!auth?.user} portrait={portrait} entree={estAdmin === true ? "/admin/fiches-a-valider" : "/galaxies"} />
      {/* L'ancien en-tête (mur de pitchs, « 10 ans » et compteurs) est
          remplacé par la galaxie. Le décompte reviendra ailleurs, place
          à décider avec Sarah. */}
      <GalaxieAccueil
        projet={projetOrbite}
        motsCles={motsCles}
        themes={themes}
        sousOrbite={
          // Visiteur, la semaine d'un CinéCrush : l'adresse email et le
          // bouton-avion. Le lien reçu mène à la page où l'on vote ; une
          // adresse nouvelle devient un profil CinéFan (07/12, Sarah).
          // CinéCrush fermé (« Bientôt, vote… ») : la case reste, pour
          // récolter les adresses avant le lancement (16/12, Sarah) ; sa page
          // étant fermée, le lien mène aux Galaxies, comme toute connexion.
          !auth?.user && (projetOrbite?.cinecrush || projetOrbite?.bientot) ? (
            <CaseEmailAvion
              label={
                <>
                  Rejoins
                  <br />
                  les CinéFans
                </>
              }
              next={projetOrbite.cinecrush ? "/cinecrush" : ""}
              hauteur={56}
              lettre={0.27}
              cinefan
              // Habit de fête des 10 ans (08/12, Sarah) : retirer `fete`
              // pour revenir au bouton rouge.
              fete
            />
          ) : null
        }
      />

      {/* L'ordre de l'accueil (01/12, Sarah) : la bande blanche « Créons
          ensemble… » et ses chiffres juste sous la galaxie, puis le titre
          des 10 ans et son feu d'artifice, les projets réalisés, et les
          témoignages. Avant (24/11) : la bande blanche venait après les
          projets réalisés (étiquette accueil-avant-bande-en-deuxieme). */}
      <section className={`${styles.bande} clair`}>
        {/* Le titre « Rejoignez WeFilmGood… » est retiré (01/12, Sarah) : la
            phrase est passée sous le titre de la galaxie. Reste celle-ci,
            en grand. */}
        {/* « Créons ensemble les Films et les Séries de demain ! » est
            remplacé (03/12, Sarah) par le titre et le texte « qui nous
            sommes », montés depuis le dessus du Wall of Fame. */}
        <h2 className={styles.bandeTitre}>
          You are the <span className={styles.rouge}>Good</span> guys&nbsp;!
          <br />
          Bienvenue sur{" "}
          <span className={styles.insecable}>
            <span className={styles.rouge}>We</span>Film<span className={styles.rouge}>Good</span>&nbsp;!
          </span>
        </h2>
        <p className={styles.manifeste}>
          Nous recherchons des histoires qui réinventent le monde, qui nous grandissent et nous
          rassemblent. Sois rebelle, lanceur d’alerte, visionnaire, salvateur, atypique, poétique,
          eco-warrior, anticonformiste, «&nbsp;badass&nbsp;»,... Comédies, films de genre,
          documentaires... Quel que soit l’imaginaire. C’est à toi créateur, producteur, comédien,
          compositeur, financier de le mettre en image pour le transmettre au public
        </p>
        {/* « Rejoins-nous » (03/12, Sarah) : revient à créer son profil. */}
        {/* En constellation bleue (03/12, Sarah) ; les autres boutons de
            l'accueil restent en nébuleuse. */}
        {/* Visiteur (07/12, Sarah) : la case email et le bouton qui se plie
            en avion — l'entrée de /connexion, sans changer de page. Membre
            connecté : le bouton d'avant. */}
        {/* Visiteur : rien ici, la case email « Rejoins-nous » est sous les
            chiffres (07/12, Sarah). Membre connecté : le bouton d'avant. */}
        {auth?.user && (
          <Link href="/connexion" className={`${formStyles.submit} ${styles.rejoins}`}>
            Rejoins-nous
          </Link>
        )}

        {/* Les chiffres de l'accueil de WFG 1 (13/11, Sarah) : l'anneau des
            talents par métier, les autres chiffres en nombres autour. Les
            libellés sont ceux de WFG 1 ; « Contrats signés » = projets au
            bandeau Signé ou Tourné. Avant : étiquette accueil-avant-anneau. */}
        {chiffres && (
          <AnneauChiffres
            total={chiffres.talents}
            libelleTotal="Talents"
            parts={[
              { label: "Scénaristes", slug: "scenariste", n: chiffres.metiers.scenariste ?? 0 },
              { label: "Réalisateurs", slug: "realisateur", n: chiffres.metiers.realisateur ?? 0 },
              { label: "Producteurs", slug: "producteur", n: chiffres.metiers.producteur ?? 0 },
              { label: "Comédiens", slug: "comedien", n: chiffres.metiers.comedien ?? 0 },
              { label: "Compositeurs", slug: "compositeur", n: chiffres.metiers.compositeur ?? 0 },
              // Les autres métiers, en plus petit (01/12, Sarah : « j'ai peur
              // qu'ils ne s'inscrivent pas s'ils ne voient pas qu'ils ont
              // leur place »). Ce sont les métiers proposés dans le profil.
              ...(
                [
                  ["Romanciers", "romancier"],
                  ["Monteurs", "monteur"],
                  ["Directeurs photo", "directeur_photo"],
                  ["Auteurs de théâtre", "auteur_theatre"],
                  ["Auteurs de BD", "auteur_bd"],
                  ["Sound designers", "sound_designer"],
                  ["Animateurs 2D/3D", "animateur_2d_3d"],
                  ["Chefs décorateurs", "chef_decorateur"],
                  ["Distributeurs", "distributeur"],
                  ["Créateurs SFX/IA", "sfx_digitaux"],
                ] as const
              )
                .map(([label, slug]) => ({ label, slug, n: chiffres.metiers[slug] ?? 0, petit: true }))
                .filter((p) => p.n > 0)
                .sort((a, b) => b.n - a.n),
            ]}
            pays={Object.entries(chiffres.pays_detail ?? {})
              .map(([code, n]) => ({
                code,
                nom: nomDuPays(code) ?? code,
                n,
                metiers: chiffres.pays_metiers?.[code] ?? {},
              }))
              .sort((a, b) => b.n - a.n)}
            compteurs={[
              { label: "Scénarios analysés", n: chiffres.fiches },
              { label: "Projets labellisés", n: chiffres.labellises },
              { label: "Contrats signés et films réalisés", n: chiffres.signes },
              // Un clic ouvre le globe des drapeaux (13/11, Sarah).
              { label: "Pays connectés", n: chiffres.pays, globe: true },
            ]}
          />
        )}

        {/* Sous les chiffres (07/12, Sarah : « ton bouton "rejoins nous" sera
            mieux ici, sous les statistiques. À la place de "découvre
            l'adhésion" ») : pour un visiteur, la case email et le bouton qui
            se plie en avion — l'entrée de /connexion, sans changer de page.
            Membre connecté : « Découvre l'adhésion », comme avant. */}
        <div className={styles.bandeFinder}>
          {auth?.user ? (
            <NuageAccueil />
          ) : (
            <div style={{ marginTop: 40 }}>
              <CaseEmailAvion
                label={
                  // « Rejoins les / 13 994 talents » (08/12, Sarah), le
                  // nombre de l'anneau ; « Rejoins-nous » s'il manque.
                  chiffres ? (
                    <>
                      Rejoins les
                      <br />
                      {chiffres.talents.toLocaleString("fr-FR")} talents
                    </>
                  ) : (
                    "Rejoins-nous"
                  )
                }
                hauteur={56}
                lettre={chiffres ? 0.27 : 0.29}
                fete
              />
            </div>
          )}
        </div>
      </section>

      {/* Les success stories sous le titre des 10 ans (24/11, Sarah). */}
      <section className={styles.stories}>
        {/* Le bouton « Success stories » est retiré (15/11, Sarah : « il n'est
            pas prêt ») ; à sa place, un titre. */}
        {/* Le couloir d'affiches (CouloirAffiches) ne retient pas la molette
            et fait passer tous les films ; depuis le 04/12 (Sarah), deux
            murs, le titre au milieu, et un clic ouvre la fiche du film.
            Avant : la galerie qui défile (GalerieSucces, gardée en réserve ;
            étiquette accueil-avant-couloir-affiches). */}
        <CouloirAffiches films={FILMS_SUCCES}>
          <h2 className={styles.storiesTitre}>Wall of Fame</h2>
        </CouloirAffiches>
        {/* La recherche (des nombres seulement), descendue de l'en-tête
            (01/12, Sarah) : après les projets réalisés, l'envie de chercher. */}
        <RechercheAccueil
          sombre
          centre
          placeholder="Recherche un projet, un comédien, un personnage"
        />
      </section>

      {/* La sphère des témoignages devant le ciel étoilé, en bas de page. */}
      {photosTemoignages.length > 0 && (
        <section className={styles.dixAns}>
          <div className={styles.dixAnsSphere}>
            <CielEtoile />
            <div style={{ position: "relative", zIndex: 1 }}>
              <SpherePhotos photos={photosTemoignages} />
              {/* Le bouton d'inscription qui était ici (15/11) est monté
                  sous les statistiques (08/12, Sarah). */}
            </div>
          </div>
        </section>
      )}

      {/* Les logos des partenaires de WFG 1 dans une bande blanche qui
          défile (13/12, préférence de Nicolas). La liste est écrite deux fois
          pour que la boucle soit sans couture ; la copie est cachée aux
          lecteurs d'écran. Le mur immobile d'avant : étiquette
          accueil-avant-bande-partenaires ; la pluie des producteurs
          (PluieProducteurs, PRODUCTEURS, en réserve) : étiquette
          accueil-avant-logos-partenaires. */}
      <section className={`${styles.bandePartenaires} clair`}>
        <h2 className={styles.storiesTitre}>Ils nous font confiance</h2>
        <div className={styles.defile}>
          <div className={styles.defilePiste}>
            {[false, true].map((copie) => (
              <ul key={String(copie)} className={styles.defileListe} aria-hidden={copie || undefined}>
                {PARTENAIRES.map((p) => (
                  <li key={p.logo}>
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={p.logo} alt={copie ? "" : p.nom} title={p.nom} width={p.largeur} height={p.hauteur} />
                  </li>
                ))}
              </ul>
            ))}
          </div>
        </div>
      </section>

      <section className={styles.stories}>
        {/* La presse sous les partenaires (13/12, Sarah : « personne ne
            cliquera sur le bouton » du Menu). Logos de la page de la Maison. */}
        <h2 className={styles.storiesTitre}>Ils parlent de nous</h2>
        <ul className={styles.logosPresse}>
          {PRESSE.map((p) => (
            <li key={p.image}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={p.image} alt={p.nom} title={p.nom} loading="lazy" />
            </li>
          ))}
        </ul>
      </section>

      {/* La barre au pouce, sur téléphone : pour les membres seulement. Un
          visiteur n'a que l'accueil, et le bouton de connexion en haut. */}
      {auth?.user && (
        <div className={styles.barreNavMobileSeule}>
          <BarreNav connecte />
        </div>
      )}

      {/* Les quatre engagements en défilement (rouge, vert, jaune, bleu)
          retirés de l'accueil le 15/11 (Sarah). Composant gardé :
          DefilementEngagements. Retour : étiquette
          accueil-avant-retrait-engagements. */}
    </>
  );
}
