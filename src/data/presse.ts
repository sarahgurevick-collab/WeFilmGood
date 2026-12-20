/**
 * Les articles de presse sur la Maison des Scénaristes et WeFilmGood
 * (26/11/2026, Sarah). Sarah les donne un à un.
 *
 * Pour chacun : le journal, la date, le titre, un court résumé et une ou deux
 * citations courtes. Depuis le 18/12/2026, à la demande de Sarah, le scan de
 * l'article est aussi en ligne quand on l'a (`pages`) : elle assume la
 * reproduction, News Tank compris.
 */
export type ArticlePresse = {
  /** Identifiant stable, pour la roue des titres. */
  id: string;
  journal: string;
  /** Date de parution, au format AAAA-MM-JJ, ou AAAA-MM si le jour est inconnu. */
  date: string;
  titre: string;
  /** Le journaliste, s'il est connu. */
  auteur?: string;
  /** Un entretien : « Propos recueillis par » au lieu de « Par ». */
  entretien?: boolean;
  resume: string;
  citations?: string[];
  /** Le lien vers l'article en ligne, s'il existe encore. */
  lien?: string;
  /**
   * Nombre de pages du scan de l'article, rangées dans
   * public/presse/scans/<id>/01.webp, 02.webp… (18/12/2026, Sarah : « Mets
   * les scans en ligne, News Tank aussi »). Originaux : Drive de la Maison,
   * copie dans ~/imports/presse-maison/articles/.
   */
  pages?: number;
};

/** Les adresses des pages du scan d'un article, dans l'ordre. */
export function scansDe(a: ArticlePresse): string[] {
  return Array.from({ length: a.pages ?? 0 }, (_, i) => `/presse/scans/${a.id}/${String(i + 1).padStart(2, "0")}.webp`);
}

export const ARTICLES_PRESSE: ArticlePresse[] = [
  {
    id: "glam-night-2012-05",
    pages: 1,
    journal: "Glam’Night",
    date: "2012-05",
    titre: "La Maison des Scénaristes",
    resume: "Présentation de la Maison des Scénaristes et de son pavillon au Festival de Cannes 2012.",
  },
  {
    id: "france-inter-2012-05-20",
    pages: 1,
    journal: "France Inter",
    date: "2012-05-20",
    titre: "Bulles de Cannes",
    resume:
      "Sur son site « Bulles de Cannes », France Inter publie un dessin de Boulet fait pendant la sixième Nuit blanche du scénario, animée par Elie-G. Abécéra à la Maison des Scénaristes.",
  },
  {
    id: "technikart-2014-05",
    pages: 3,
    journal: "Technikart",
    date: "2014-05",
    titre: "Partenariat Technikart Cannes 2014",
    resume:
      "Le quotidien de Technikart à Cannes annonce les rencontres du Pavillon des Scénaristes dans ses numéros des 16, 19 et 20 mai 2014.",
  },
  {
    id: "the-hollywood-reporter-2014-05-16",
    pages: 1,
    journal: "The Hollywood Reporter",
    date: "2014-05-16",
    titre: "Strike",
    resume:
      "Pendant le Festival de Cannes 2014, le quotidien américain raconte les grèves en France et le projet de réforme de l’assurance chômage qui inquiète comédiens, scénaristes et techniciens. Sarah Gurevick, cofondatrice de la Maison des Scénaristes, témoigne.",
  },
  {
    id: "20-minutes-2014-05-19",
    pages: 1,
    journal: "20 minutes",
    date: "2014-05-19",
    titre: "Une fiction affranchie de la vision documentaire",
    auteur: "Stéphane Leblanc",
    resume:
      "Article sur le film Saint Laurent : son scénariste, Thomas Bidegain, est rencontré avant un débat professionnel à la Maison des Scénaristes.",
  },
  {
    id: "news-tank-2015-06-01",
    pages: 5,
    journal: "News Tank Digital",
    date: "2015-06-01",
    titre: "« L’idée est d’inverser un peu le système »",
    auteur: "Florian Krieg",
    entretien: true,
    resume:
      "Entretien avec Sarah Gurevick et Nicolas Zappi, cofondateurs de la Maison des Scénaristes, au lendemain du 68e Festival de Cannes : 250 projets reçus, 24 sélectionnés et présentés aux producteurs en trois sessions. Ils reviennent sur le marché du « on spec », le vidéo pitch anonyme et le bilan de quatre années à Cannes : 41 contrats signés pour 150 projets présentés.",
    citations: [
      "Généralement, ce sont les producteurs qui sont derrière la table et les auteurs qui défilent, nous faisons le contraire.",
      "90 % de nos auteurs sélectionnés sont des professionnels.",
    ],
  },
  {
    id: "metro-2012-05-22",
    pages: 1,
    journal: "Métro",
    date: "2012-05-22",
    titre: "Les scénaristes ont leur rendez-vous",
    auteur: "Fabien Binacchi",
    resume:
      "La Maison des Scénaristes ouvre son premier pavillon à Cannes, au village international. Sarah Gurevick et Nicolas Zappi y reçoivent auteurs et producteurs : une quarantaine de pitchs choisis sur près de trois cents, des tables rondes et une Nuit blanche du scénario.",
  },
  {
    id: "wggb-2013-06-04",
    pages: 2,
    journal: "WGGB",
    date: "2013-06-04",
    titre: "Pitching at Cannes",
    auteur: "Paul Goetzee",
    resume:
      "Un scénariste de Liverpool, choisi parmi 350 candidatures, raconte son séjour à Cannes avec la Maison des Scénaristes : des producteurs viennent à lui, l’écoutent et demandent à lire ses scénarios. Article en anglais.",
  },
  {
    id: "planete-info-2013-09-20",
    pages: 6,
    journal: "Planète Info",
    date: "2013-09-20",
    titre: "Le scénariste à Cannes : un étrange animal ?",
    auteur: "Laure Broulard",
    resume:
      "Une enquête sur la place du scénariste dans le cinéma français, et sur le combat de la Maison des Scénaristes pour revaloriser ce métier : plus de 300 scénarios reçus, 30 auteurs invités à Cannes.",
  },
  {
    id: "le-film-francais-2014-05",
    pages: 1,
    journal: "Le Film français",
    date: "2014-05",
    titre: "La Maison des Scénaristes organise le Pavillon des Scénaristes",
    resume:
      "Troisième année du pavillon au village Pantiero : des rencontres quotidiennes avec les scénaristes des films en compétition et des pitchs devant les producteurs, avec le soutien de la SACD, du CNC et de la Writers Guild of America.",
  },
  {
    id: "france-3-auvergne-2015-02-02",
    pages: 6,
    journal: "France 3 Auvergne",
    date: "2015-02-02",
    titre: "Le long parcours du court au long",
    auteur: "Fabien Gandilhon",
    resume:
      "Au Festival du court métrage de Clermont-Ferrand, les rencontres « Du Court au Long » réunissent 16 auteurs et 17 producteurs : quinze minutes en tête-à-tête pour donner envie de produire un premier long métrage.",
  },
  {
    id: "la-montagne-2015-02-03",
    pages: 1,
    journal: "La Montagne",
    date: "2015-02-03",
    titre: "Quand Krawczyk dormait chez l’habitant",
    resume:
      "Gérard Krawczyk se souvient de ses débuts au Festival du court métrage de Clermont-Ferrand, avant la masterclass qu’il y donne à l’initiative de la Maison des Scénaristes et de Sauve qui peut le court métrage.",
  },
  {
    id: "ecran-total-2015-05",
    pages: 1,
    journal: "Écran total",
    date: "2015-05",
    titre: "Le scénario avant tout",
    resume:
      "Quatrième année du pavillon à Cannes. Bilan des trois premières : plus de 200 auteurs invités, 38 contrats signés, et le long métrage New Territories sélectionné par l’Acid. Au programme, 24 auteurs et une master class de Chris Sparling.",
  },
  {
    id: "la-ruche-media-2015-10-14",
    journal: "La Ruche Media",
    date: "2015-10-14",
    titre: "Sarah Gurevick et Nicolas Zappi : les scénaristes en bonnes mains !",
    auteur: "Yasmina Jaafar",
    entretien: true,
    resume:
      "Entretien avec les deux fondateurs de la Maison des Scénaristes : pourquoi ils l’ont créée, comment ils travaillent avec les auteurs et les producteurs, et le bilan de quatre ans, avec 41 projets qui ont trouvé un producteur.",
    lien: "https://www.laruchemedia.com/2015/10/14/sarah-gurevick-et-nicolas-zappi-les-scenaristes-en-bonnes-mains/",
  },
  {
    id: "ctvm-2016-04-27",
    pages: 1,
    journal: "CTVM",
    date: "2016-04-27",
    titre: "Yanie Dupont-Hébert au Pavillon international des scénaristes de Cannes",
    resume:
      "La scénariste et réalisatrice québécoise présente Lola et moi à Cannes, à l’invitation de la Maison des Scénaristes : l’un des 24 projets retenus sur 235, et le seul venu du Canada.",
  },
  {
    id: "radio-canada-2016-05-21",
    journal: "Radio-Canada",
    date: "2016-05-21",
    titre: "Une cinéaste québécoise en mission à Cannes",
    resume:
      "Reportage à Cannes avec Yanie Dupont-Hébert, qui cherche un coproducteur français pour son premier long métrage grâce aux rencontres de la Maison des Scénaristes.",
    lien: "https://ici.radio-canada.ca/nouvelle/782939/yanie-dupont-hebert-cannes-realisatrice-scenariste",
  },
  {
    id: "cineuropa-2017-06-15",
    journal: "Cineuropa",
    date: "2017-06-15",
    titre: "La Maison des Scénaristes lance WeFilmGood",
    resume:
      "La naissance de WeFilmGood : en un mois, plus de 200 producteurs inscrits et plus de 80 projets présentés en videopitch.",
    lien: "https://cineuropa.org/fr/newsdetail/329677/",
  },
  {
    id: "la-presse-2018-05-05",
    journal: "La Presse",
    date: "2018-05-05",
    titre: "Un Québécois à la Maison des scénaristes à Cannes",
    auteur: "André Duchesne",
    resume:
      "Transport, en commun, le long métrage de Richard Lacombe, est l’un des 19 projets internationaux présentés au Marché du film par la Maison des Scénaristes, et le seul du Canada.",
    lien: "https://www.lapresse.ca/cinema/festivals-de-cinema/festival-de-cannes/201805/04/01-5173237-un-quebecois-a-la-maison-des-scenaristes-a-cannes.php",
  },
  {
    id: "ouest-france-2018-05-21",
    journal: "Ouest-France",
    date: "2018-05-21",
    titre: "Rashed Mdini distingué à Cannes",
    resume:
      "Le cinéaste sarthois reçoit à Cannes un prix pour l’ensemble de son œuvre, l’année où la Maison des Scénaristes le sélectionne aussi.",
    lien: "https://www.ouest-france.fr/pays-de-la-loire/la-fleche-72200/rashed-mdini-distingue-cannes-5775197",
  },
  {
    id: "le-devoir-2019-01-30",
    journal: "Le Devoir",
    date: "2019-01-30",
    titre: "Maxime-Claude L’Écuyer à Clermont-Ferrand",
    resume:
      "Son projet de court métrage Résonance est le seul projet canadien retenu par la Maison des Scénaristes pour les rencontres du Festival du court métrage de Clermont-Ferrand.",
    lien: "https://www.ledevoir.com/culture/546660/maxime-claude-l-ecuyer-a-clermont-ferrand",
  },
];
