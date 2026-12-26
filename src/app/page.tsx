import Link from "next/link";
import { destinationPresse, PRESSE } from "@/data/association";
import { ARTICLES_PRESSE } from "@/data/presse";
import { PARTENAIRES } from "@/data/partenaires";
import BarreNav from "@/components/BarreNav";
import AnneauChiffres from "@/components/AnneauChiffres";
import CouloirAffiches, { type FilmCouloir } from "@/components/CouloirAffiches";
import CielEtoile from "@/components/CielEtoile";
import EnTeteAnime from "@/components/EnTeteAnime";
import { portraitDuMembre } from "@/lib/portrait-membre";
import GalaxieAccueil from "@/components/GalaxieAccueil";
import { CINEFAN_MONTRE } from "@/lib/cinecrush-ouvert";
import { nombreDeCinefans } from "./cinefan/compte";
import RechercheAccueil from "@/components/RechercheAccueil";
import HashSession from "@/components/HashSession";
import NuageAccueil from "@/components/NuageAccueil";
import SpherePhotos, { type PhotoSphereItem } from "@/components/SpherePhotos";
import { SOUTIENS_CINEASTES } from "@/data/soutiensCineastes";
import { SUCCESS_STORIES_BLOG } from "@/data/successStoriesBlog";
import { auteursFemmesHommes, chiffresAccueil, notesDesAnalyses } from "@/lib/chiffres-accueil";
import { chargerProjetOrbite } from "@/lib/orbite";
import { nomDuPays } from "@/lib/pays";
import { createClient } from "@/lib/supabase/server";
import CaseEmailAvion from "@/components/CaseEmailAvion";
import styles from "./page.module.css";
import { photoNette } from "@/lib/photo";
import { ponctuationCollee } from "@/lib/ponctuation";
import { metierTemoin, prenomDe } from "@/lib/temoins";
import { CONTRATS_SIGNES } from "@/data/association";

// Le couloir du Wall of Fame : l'affiche quand on l'a, sinon l'image. Le
// titre, l'auteur et le palmarès servent à la fiche ouverte au clic.
const FILMS_SUCCES: FilmCouloir[] = SUCCESS_STORIES_BLOG.flatMap((s) => {
  const src = s.affiche ?? s.image;
  return src ? [{ src, titre: s.titre, auteur: s.auteur, palmares: s.palmares ?? null }] : [];
});


export default async function Home({ searchParams }: { searchParams: Promise<{ apercu?: string }> }) {
  const { apercu } = await searchParams;
  const supabase = await createClient();

  const [{ data: auth }, projetOrbite, { data: temoignages }, chiffres] = await Promise.all([
    supabase.auth.getUser(),
    chargerProjetOrbite(),
    // Les témoignages publics (vue temoignages_publics, migration 0023),
    // lisibles sans compte : la sphère des « 10 ans » sous la galaxie.
    supabase
      .from("temoignages_publics")
      .select("id, nom, avatar_url, testimonial, categorie, metier")
      .returns<{ id: string; nom: string | null; avatar_url: string | null; testimonial: string | null; categorie: string | null; metier: string | null }[]>(),
    chiffresAccueil(),
  ]);
  const auteurs = await auteursFemmesHommes();
  const notes = await notesDesAnalyses();
  const photosMembres: PhotoSphereItem[] = (temoignages ?? []).map((t) => ({
    id: t.id,
    src: photoNette(t.avatar_url),
    // Témoignages anonymes (04/11, Sarah) : la photo reste, le nom de famille
    // ne quitte pas le serveur. Depuis le 18/12 (Sarah), le prénom seul et le
    // métier se lisent dans la fenêtre du témoignage.
    alt: "Membre WeFilmGood",
    titre: prenomDe(t.nom) ?? undefined,
    credits: metierTemoin(t.categorie, t.metier),
    description: t.testimonial ? ponctuationCollee(t.testimonial) : undefined,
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
      description: ponctuationCollee(s.citation),
    });
  });

  // « Sur la même planète » n'est pas dans le Menu de l'accueil (01/12,
  // Sarah : « comme une surprise ») : on le découvre une fois dans la
  // plateforme, dans le Menu de la barre noire (MenuBarre).

  // Déjà connecté, le bonhomme mène où mène une connexion (02/12, Sarah) :
  // les Galaxies, ou les fiches à valider pour l'administration.
  const { data: estAdmin } = auth?.user ? await supabase.rpc("is_admin") : { data: false };
  const cinefans = CINEFAN_MONTRE ? await nombreDeCinefans() : null;
  // Son portrait à la place du bonhomme (07/12, Sarah : « Oui, mets ma photo »).
  const portrait = auth?.user ? await portraitDuMembre(supabase, auth.user.id) : null;

  return (
    <>
      <HashSession />
      <EnTeteAnime connecte={!!auth?.user} portrait={portrait} entree={estAdmin === true ? "/admin/suivi" : "/galaxies"} />
      {/* L'ancien en-tête (mur de pitchs, « 10 ans » et compteurs) est
          remplacé par la galaxie. Le décompte reviendra ailleurs, place
          à décider avec Sarah. */}
      <GalaxieAccueil
        projet={projetOrbite}
        // L'administration, connectée, voit la case email du visiteur avec /?apercu=1 (17/12, Sarah).
        visiteur={!auth?.user || (estAdmin === true && apercu === "1")}
        // Le lien vers la page des CinéFans (26/12, Sarah), une fois la vitrine ouverte.
        cinefans={cinefans}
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
        {/* Le texte « Nous recherchons des histoires… » est monté dans la
            galaxie, sous la case email du côté Pro (18/12, Sarah). */}
        {/* « Rejoins-nous » (03/12, Sarah) : revient à créer son profil. */}
        {/* En constellation bleue (03/12, Sarah) ; les autres boutons de
            l'accueil restent en nébuleuse. */}
        {/* Visiteur (07/12, Sarah) : la case email et le bouton qui se plie
            en avion — l'entrée de /connexion, sans changer de page. Membre
            connecté : le bouton d'avant. */}
        {/* Visiteur : rien ici, la case email « Rejoins-nous » est sous les
            chiffres (07/12, Sarah). Membre connecté : le bouton d'avant. */}
        {/* Le bouton bleu « Rejoins-nous », que seuls les membres connectés
            voyaient, est retiré (18/12, Sarah) : étiquette
            accueil-avant-retrait-bouton-rejoins. */}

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
                  ["Dramaturges", "auteur_theatre"],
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
            auteurs={auteurs ?? undefined}
            compteurs={[
              // Sous les deux chiffres (22/12, Sarah : « C'est ici qu'il faut
              // mettre le % pour les 2 chiffres ») : la part des analyses
              // livrées notées 1 ou 2 étoiles, et la part des scénarios
              // analysés qui sont labellisés.
              {
                label: "Scénarios analysés",
                n: chiffres.fiches,
                // « 92 % d’auteurs satisfaits » (Sarah, 22/12) : « 4,7 % de mauvaises
                // notes » se lisait comme des notes données par WeFilmGood aux projets.
                sous: notes ? `${Math.round((100 * notes.satisfaites) / notes.livrees)} % d’auteurs satisfaits` : undefined,
              },
              {
                label: "Projets labellisés",
                n: chiffres.labellises,
                // « 2 projets sur 10 » (« 2/10 » se lisait comme une note) plutôt que 22,2 % (22/12, Sarah : « C'est
                // peut-être plus clair ? »).
                sous: chiffres.fiches ? `${Math.round((10 * chiffres.labellises) / chiffres.fiches)} projets sur 10` : undefined,
              },
              { label: "Contrats signés et films réalisés", n: CONTRATS_SIGNES },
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
              <SpherePhotos
                photos={photosTemoignages}
                // Seuls les cinéastes sortent de la sphère en exemple : les
                // membres ont maintenant un prénom et un métier, eux aussi.
                vedettes={SOUTIENS_CINEASTES.map((s) => s.id)}
              />
              {/* Tous les lire d'un coup (18/12, Sarah) : le nombre est
                  compté, il suit les témoignages validés. */}
              <p className={styles.tousLesTemoignages}>
                <Link href="/ils-temoignent">
                  {photosTemoignages.length.toLocaleString("fr-FR")} témoignages
                </Link>
              </p>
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
              {/* Le logo ouvre directement l'article chez le journal (18/12,
                  Sarah) ; s'il n'est plus en ligne, sa fiche sur /presse ;
                  sans article connu, il reste une image. */}
              {destinationPresse(p, ARTICLES_PRESSE) ? (
                <a
                  href={destinationPresse(p, ARTICLES_PRESSE)!.href}
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label={`${p.nom} : lire l’article`}
                >
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={p.image} alt="" title={p.nom} loading="lazy" />
                </a>
              ) : (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={p.image} alt={p.nom} title={p.nom} loading="lazy" />
              )}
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
