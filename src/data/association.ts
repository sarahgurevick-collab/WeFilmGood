/*
 * La page « Maison des Scénaristes » (/association) : les textes du site
 * maisondesscenaristes.org repris tels quels le 15/10/2026 (décision de
 * Sarah), images copiées dans public/association. Les anciens liens vers
 * le blog du site ne sont pas repris : ce site va disparaître.
 */

export const PHILOSOPHIE = [
  "Depuis 2012, nous plaçons le scénario au cœur du processus artistique et financier de tous les films et tissons des passerelles entre les différentes cultures pour favoriser la création d'écritures nouvelles et d'œuvres universelles.",
  "Nous nous efforçons de multiplier la présence d'auteurs dans les plus grands festivals internationaux pour leur offrir une opportunité de promouvoir en direct leurs œuvres auprès des producteurs, des talents du monde entier et du grand public.",
];

export const CHIFFRES: { valeur: number; prefixe?: string; label: string }[] = [
  { valeur: 9171, label: "Scénarios analysés" },
  { valeur: 1325, label: "Scénarios Labellisés" },
  { valeur: 100, prefixe: "+", label: "Courts métrages réalisés" },
  { valeur: 23, label: "Longs métrages" },
  { valeur: 155, label: "Pays Connectés" },
  { valeur: 357, label: "Contrats signés" },
];

/**
 * Les contrats signés (22/12/2026, Sarah : « mettre le même chiffre pour les
 * contrats signés sur WeFilmGood ») : l'accueil et le fichier des IA
 * reprennent ce nombre de la Maison, au lieu de compter les bandeaux Signé
 * et Tourné (141 ce jour-là, loin du vrai : les producteurs ne préviennent
 * pas). Il ne bouge donc plus tout seul.
 */
export const CONTRATS_SIGNES = CHIFFRES.find((c) => c.label === "Contrats signés")!.valeur;

export const HISTOIRE: { date: string; texte: string }[] = [
  { date: "2011-2012", texte: "Le début d'une très belle aventure humaine et la naissance du 1er pavillon des Scénaristes au festival de Cannes." },
  { date: "2012", texte: "1er pavillon des Scénaristes au festival de Cannes" },
  { date: "2013 - 2016", texte: "3 années de préparation avant la présentation à Cannes" },
  { date: "2014", texte: "1er succès 1ère sélection à Cannes (Acid) de « New Territories » de Fabianny Deschamps." },
];

export type FilmAssociation = {
  titre: string;
  auteurs: string;
  selection: string;
  distinction?: string;
  lien?: { libelle: string; href: string };
  image: string;
};

export const FILMS: FilmAssociation[] = [
  {
    titre: "My Little One",
    auteurs: "de Frédéric Choffat et Julie Gilbert",
    selection: "Sélection Maison des Scénaristes Cannes 2013",
    distinction: "Sortie en salle le 27 février 2019",
    lien: { libelle: "Voir la bande annonce", href: "https://www.youtube.com/watch?v=-PpsbodQyMI" },
    image: "/association/films/my-little-one.jpg",
  },
  {
    titre: "New Territories",
    auteurs: "de Fabianny Deschamps",
    selection: "Sélection Maison des Scénaristes 2013",
    distinction: "Sélection ACID Festival de Cannes 2014",
    lien: { libelle: "Bande annonce du film", href: "https://www.youtube.com/watch?v=7uuDwOy8BN8" },
    image: "/association/films/new-territories.jpg",
  },
  {
    titre: "Negative Space",
    auteurs: "de Ru Kuwahata & Max Porter",
    selection: "Sélection Maison des Scénaristes Clermont-Ferrand 2015",
    distinction: "Nominé aux Oscars 2018 pour le meilleur film d'animation",
    lien: { libelle: "Voir le film", href: "https://www.arte.tv/fr/videos/062197-000-A/negative-space/" },
    image: "/association/films/negative-space.jpg",
  },
  {
    titre: "Ava",
    auteurs: "de Sadaf Foroughi",
    selection: "Sélection Maison des Scénaristes Cannes 2014",
    distinction: "9 nominations aux Ecrans Canadiens 2018",
    lien: { libelle: "Bande annonce du film", href: "https://www.youtube.com/watch?v=rF9pDPmF3is" },
    image: "/association/films/ava.jpg",
  },
  {
    titre: "Les Bienheureux",
    auteurs: "de Sofia Djama",
    selection: "Sélection Maison des Scénaristes Cannes 2014",
    distinction: "Prix d'interprétation pour Lyna Khoudri à la Mostra de Venise 2017",
    lien: { libelle: "Bande annonce du film", href: "https://www.youtube.com/watch?v=-z8o9q0OB4E" },
    image: "/association/films/les-bienheureux.jpg",
  },
  {
    titre: "Sur la peau",
    auteurs: "Un film de Srinath",
    selection: "Sélection Maison des Scénaristes à Cannes en 2015",
    distinction: "Sortie début 2019",
    image: "/association/films/sur-la-peau.jpg",
  },
  {
    titre: "L'allée des siffleurs",
    auteurs: "de Julien Hérichon",
    selection: "Sélection Maison des Scénaristes Paris Court Devant 2015",
    distinction: "Sélection Festival de Cannes 2018 (court métrage Unifrance)",
    image: "/association/films/l-allee-des-siffleurs.jpg",
  },
  {
    titre: "You will die at twenty",
    auteurs: "Amjad Abu Alala",
    selection: "Sélection Maison des Scénaristes Cannes 2017",
    distinction: "Prix du premier Film à la Mostra de Venise 2019",
    image: "/association/films/you-will-die-at-twenty.jpg",
  },
];

export const WALL_OF_FAME: { titre: string; mention?: string }[] = [
  { titre: "Les bienheureux", mention: "LM primé à Venise et short listé aux César 2018" },
  { titre: "Negative Space", mention: "CM nominé aux Oscars 2018!" },
  { titre: "New territories" },
  { titre: "AVA" },
  { titre: "Doha", mention: "soutien à la Production" },
  { titre: "Au nom de la fraise..." },
  { titre: "Sur la peau", mention: "Sortie Automne 2018!" },
  { titre: "L'allée des siffleurs", mention: "LM en casting" },
  { titre: "Los hombres no lloran", mention: "LM en casting" },
  { titre: "Walter", mention: "LM en casting" },
  { titre: "Being Anna" },
  { titre: "My little one", mention: "Sortie le 27 février 2019" },
];

const CANNES = "Festival de Cannes";
export const RENCONTRES: { image: string; legende: string }[] = [
  CANNES, CANNES, CANNES, CANNES, CANNES, CANNES, CANNES, CANNES, CANNES,
  "Festival de Cannes « Nuit Blanche du Scénario » animée par Élie G. Abécéra",
  "Festival de Cannes « Nuit Blanche du Scénario » animée par Georges Ruquet",
  "Festival de Clermont-Ferrand", "Festival de Clermont-Ferrand", "Festival de Clermont-Ferrand",
  "Paris Courts Devant", "Paris Courts Devant", "Paris Courts Devant",
].map((legende, i) => ({ image: `/association/rencontres/${String(i + 1).padStart(2, "0")}.jpg`, legende }));

/* `article` : l'identifiant de l'article de ce journal sur la page /presse
   (src/data/presse.ts). Le logo y mène ; sans article, il reste une image
   (18/12/2026, Sarah : « on clique et il ne se passe rien »). */
/* `lien` : pour un journal sans fiche sur /presse, l'adresse de l'article
   chez lui (relevé du 13/12 de maisondesscenaristes.org). */
export const PRESSE: { nom: string; image: string; article?: string; lien?: string }[] = [
  // Les huit premiers dans l'ordre voulu par Sarah (20/12/2026).
  { nom: "Cineuropa", image: "/association/presse/cineuropa-couleurs.png", article: "cineuropa-2017-06-15" },
  { nom: "WGGB", image: "/association/presse/wggb.png", article: "wggb-2013-06-04" },
  { nom: "The Hollywood Reporter", image: "/association/presse/the-hollywood-reporter.png", article: "the-hollywood-reporter-2014-05-16" },
  { nom: "Métro", image: "/association/presse/metro.png", article: "metro-2012-05-22" },
  { nom: "20 minutes", image: "/association/presse/20-minutes.png", article: "20-minutes-2014-05-19" },
  { nom: "Le Film français", image: "/association/presse/le-film-francais.png", article: "le-film-francais-2014-05" },
  { nom: "Écran total", image: "/association/presse/ecran-total.png", article: "ecran-total-2015-05" },
  { nom: "Technikart", image: "/association/presse/technikart.png", article: "technikart-2014-05" },
  { nom: "Le Devoir", image: "/association/presse/le-devoir.png", article: "le-devoir-2019-01-30" },
  { nom: "CTVM", image: "/association/presse/ctvm.png", article: "ctvm-2016-04-27" },
  { nom: "La Presse", image: "/association/presse/la-presse.png", article: "la-presse-2018-05-05" },
  { nom: "Ouest-France", image: "/association/presse/ouest-france.png", article: "ouest-france-2018-05-21" },
  { nom: "France 3 Auvergne", image: "/association/presse/france-3-auvergne.png", article: "france-3-auvergne-2015-02-02" },
  { nom: "France Inter", image: "/association/presse/france-inter.png", article: "france-inter-2012-05-20" },
  { nom: "Radio-Canada", image: "/association/presse/radio-canada.png", article: "radio-canada-2016-05-21" },
  { nom: "Le Journal de Montréal", image: "/association/presse/journal-de-montreal.png",
    lien: "https://www.journaldemontreal.com/2016/04/26/la-realisatrice-yanie-dupont-hebert-sera-a-cannes" },
  { nom: "La Montagne", image: "/association/presse/la-montagne.png", article: "la-montagne-2015-02-03" },
  { nom: "News Tank Culture", image: "/association/presse/news-tank.png", article: "news-tank-2015-06-01" },
  { nom: "médiaClub", image: "/association/presse/mediaclub.png",
    lien: "https://www.mediaclub.fr/actualites/la-maison-des-scenaristes-lance-wefilmgood-2" },
  { nom: "La Ruche Media", image: "/association/presse/la-ruche-media.png", article: "la-ruche-media-2015-10-14" },
  { nom: "Ciné-Woman", image: "/association/presse/cine-woman.png",
    lien: "http://www.cine-woman.fr/new-territories/" },
  { nom: "Planète Info", image: "/association/presse/planete-info.png", article: "planete-info-2013-09-20" },
  { nom: "Glam'Night", image: "/association/presse/glam-night.png", article: "glam-night-2012-05" },
  { nom: "MIA", image: "/association/presse/mia.png",
    lien: "https://www.miamarket.it/italiano-wefilmgood-e-nata-la-piattaforma-per-i-videopitch-online-creata-da-maison-des-scenaristes/" },
  // L'Inis remplace Groupe PVP, qui n'existe plus (Sarah, 20/12/2026) : la page
  // de Yanie Dupont-Hébert y cite le Pavillon des Scénaristes de Cannes.
  { nom: "L’inis", image: "/association/presse/inis.png",
    lien: "https://inis.qc.ca/bottin/yanie-dupont-hebert" },
  // Tportal remplace SEEbiz, dont l'article a disparu (Sarah, 20/12/2026) :
  // Karla Lulić et son projet « Burgeis » à la Maison des Scénaristes
  // (« Kuća scenarista »), Cannes 2016.
  { nom: "Tportal", image: "/association/presse/tportal.png",
    lien: "https://www.tportal.hr/kultura/clanak/hrvatska-kinematografija-na-festivalu-u-cannesu-20160510" },
  // Novi list remplace Informativa (Sarah, 20/12/2026) : même dépêche que
  // Tportal, Karla Lulić à la Maison des Scénaristes (« Kuća scenarista »).
  { nom: "Novi list", image: "/association/presse/novi-list.png",
    lien: "https://www.novilist.hr/mozaik/film/hrvatska-kinematografija-na-festivalu-u-cannesu-od-11-do-22-svibnja/" },
  { nom: "Scena", image: "/association/presse/scena.png",
    lien: "https://www.scena.hr/televizija/karla-lulic-cannes-film-festival/" },
  { nom: "Prigorski.hr", image: "/association/presse/prigorski.png",
    lien: "https://prigorski.hr/hrvatski-kratkometrazni-projekt-na-radionici-u-clermont-ferrandu/" },
  // Ajouté par Sarah le 20/12/2026 : la page qui réunit les articles de
  // FilmFestivals.com sur la Maison (ouverture en 2012, Thomas Bidegain en 2014).
  { nom: "FilmFestivals.com", image: "/association/presse/filmfestivals.png",
    lien: "https://www.filmfestivals.com/fr/taxonomy/term/31712" },
  // Ajouté par Sarah le 20/12/2026 : l'appel à projets de Cannes 2021 avec la SACD.
  { nom: "PresseLib", image: "/association/presse/presselib.png",
    lien: "https://presselib.com/article/cinema-maison-scenaristes-wefilmgood" },
];

export const CONTACT = {
  email: "maisondesscenaristes@gmail.com",
  calendly: "https://calendly.com/maisondesscenaristes",
  facebook: "https://www.facebook.com/MDScenaristes/",
  // Le site ne donne pas de compte Instagram de l'association (le lien trouvé est personnel).
  instagram: null as string | null,
  photographe: "https://www.facebook.com/MelleMaryPhotoGraphe/",
};

export const PRODUCTEURS: { nom: string; lien?: string }[] = [
  { nom: "24 Mai production", lien: "http://24maiproduction.com/" },
  { nom: "1.85 Films", lien: "http://www.unifrance.org/annuaires/societe/348209/1-85-films" },
  { nom: "25 Films", lien: "http://www.unifrance.org/annuaires/societe/343825/2425-films" },
  { nom: "Agence Art In Situ", lien: "http://aais.pro" },
  { nom: "Adage Production" },
  { nom: "Adastra Films", lien: "https://www.adastra-films.com/" },
  { nom: "AE Films", lien: "http://www.aefilms.fr/" },
  { nom: "Agm Production", lien: "http://www.agmusic.co.uk/" },
  { nom: "ALI Prod" },
  { nom: "Alliance Productions", lien: "http://www.alliance-productions.fr/" },
  { nom: "Aloha Production", lien: "http://www.aloha-films.com/?lang=fr" },
  { nom: "Ambre Films", lien: "http://www.unifrance.org/annuaires/societe/354377/ambre-films" },
  { nom: "Amc2 Productions", lien: "http://www.amc2-productions.com/index.php" },
  { nom: "AMG Pictures", lien: "https://pro-labs.imdb.com/company/co0478146" },
  { nom: "Année Zéro Production", lien: "http://www.annee0.com/_/category/actualite/" },
  { nom: "Antevita Films", lien: "http://www.antevita.lu/" },
  { nom: "Apaches Films", lien: "http://www.apache-films.com/" },
  { nom: "Art et Essai production", lien: "http://www.artetessai.ca/" },
  { nom: "Affreux, sales et Méchant", lien: "http://www.asm-prod.com/" },
  { nom: "Artless Collective", lien: "https://www.artlesscollective.com/" },
  { nom: "Autumn Productions", lien: "http://autumnproductions.ca/" },
  { nom: "Avalon Films", lien: "http://www.lesfilmsdavalon.fr/" },
  { nom: "AW Studio", lien: "http://www.awstudios.com/AWS/Home.html" },
  { nom: "Bagan Films", lien: "http://www.baganfilms.com/" },
  { nom: "Bango Prodcutions", lien: "http://bango-productions.com/" },
  { nom: "Barry Company", lien: "http://www.barrycompany.com.br/" },
  { nom: "Beyond Productions", lien: "http://www.beyondproduction.fr/" },
  { nom: "Bien ou Bien Productions", lien: "https://www.bienoubienproductions.fr" },
  { nom: "Bizibi", lien: "http://bizibi.fr/" },
  { nom: "BKM OnLine", lien: "https://www.bkmonline.net/en/homepage" },
  { nom: "Blast Productions", lien: "http://www.blast-production.fr/" },
  { nom: "Blue Monday Prod", lien: "https://www.bluemonday.fr/" },
  { nom: "Blue Movies Productions", lien: "http://bluemoviesproduction.com/" },
  { nom: "BOB Filmhouse Inc", lien: "https://pro-labs.imdb.com/company/co0286970" },
  { nom: "Bobilux", lien: "http://bobilux.fr/" },
  { nom: "Bogie Films", lien: "http://bogiefilms.com/" },
  { nom: "Bord Cadre Films", lien: "http://bordcadrefilms.com/" },
  { nom: "Brightlight Pictures", lien: "http://www.brightlightpictures.com/" },
  { nom: "Bullit Films", lien: "http://bullittfilm.dk/" },
  { nom: "Burgat Productions" },
  { nom: "Cams Productions" },
  { nom: "Carlito Films", lien: "http://www.unifrance.org/annuaires/societe/321487/carlito" },
  { nom: "CG Cinéma", lien: "http://www.unifrance.org/annuaires/societe/352164/cg-cinema" },
  { nom: "Charlie Bus Production", lien: "https://www.facebook.com/Charlie-bus-Production-230917326973810/" },
  { nom: "Chasseurs Films", lien: "https://www.chasseursfilms.com/" },
  { nom: "Cinema De Facto", lien: "http://www.cinemadefacto.com/" },
  { nom: "Cinerabasse", lien: "http://cinerabasse.fr/" },
  { nom: "Come and See", lien: "http://www.comandsee.com/comandsee.html" },
  { nom: "Contrepoint Production", lien: "http://contrepoint-production.fr/" },
  { nom: "Day For Night", lien: "http://dayfornight.eu/" },
  { nom: "De Film en Aiguille", lien: "http://www.defilmsenaiguille.com/" },
  { nom: "Demente Contenido SA", lien: "http://demente.co/" },
  { nom: "Diaphana", lien: "http://diaphana.fr/" },
  { nom: "Digital Documentaries" },
  { nom: "Diva Girl Productions", lien: "http://www.divagirlproductions.com/" },
  { nom: "Dobro Films", lien: "http://www.dobro-films.com/" },
  { nom: "Dolce Vita films", lien: "http://www.dolcevita-films.com/" },
  { nom: "Dragway Films", lien: "https://www.dragway-productions.com/" },
  { nom: "Due Monete" },
  { nom: "Easy Tiger Films", lien: "http://www.unifrance.org/annuaires/societe/349986/easy-tiger" },
  { nom: "Eaux Vives Productions", lien: "http://www.eauxvivesproductions.com/" },
  { nom: "Ecce Films", lien: "http://eccefilms.fr/" },
  { nom: "Eléphant Cinéma", lien: "http://www.elephant-groupe.com/cinema/" },
  { nom: "Elissa Films" },
  { nom: "Ellabel Production", lien: "http://ellabel.free.fr/" },
  { nom: "Epuar", lien: "http://epuar.com/" },
  { nom: "Euro Films TV" },
  { nom: "Far Center Films" },
  { nom: "Far Films", lien: "http://www.farfilms.com/" },
  { nom: "Far Media Investment" },
  { nom: "Ferris et Brockman Production", lien: "http://www.ferris-brockman.com/" },
  { nom: "Film Nouveau" },
  { nom: "Floreal Films", lien: "http://www.florealfilms.com/" },
  { nom: "Forge Prod", lien: "http://forge-prod.com/" },
  { nom: "Forsero Prod", lien: "http://www.forsero.com/" },
  { nom: "Gasp Films", lien: "http://gaspfilms.com/" },
  { nom: "Gaumont Production", lien: "http://www.gaumont.fr/fr/qui.html" },
  { nom: "Gengiskhan Production", lien: "https://www.gengiskhan.paris/" },
  { nom: "George Wood Movie", lien: "http://www.georgewoodmovie.com/" },
  { nom: "Goonworks Films", lien: "http://www.goonworksfilms.com/" },
  { nom: "Haiku Films", lien: "http://www.unifrance.org/annuaires/societe/351370/haiku-films" },
  { nom: "Haleysun Productions", lien: "http://www.haleysunproduction.fr/" },
  { nom: "Haut et Court", lien: "http://www.hautetcourt.com/" },
  { nom: "Haut Les Mains Prod", lien: "http://hautlesmainsproductions.fr/" },
  { nom: "Hippocampe Productions", lien: "http://www.hippocampe-productions.com/" },
  { nom: "House on Films" },
  { nom: "Hybrid Films", lien: "http://hybridfilms.fr/" },
  { nom: "Ibarra Films" },
  { nom: "Iconoclasts Films", lien: "http://www.unifrance.org/annuaires/societe/350916/iconoclast-films" },
  { nom: "Image 30" },
  { nom: "Incognita", lien: "http://www.unifrance.org/annuaires/societe/350183/incognita-films" },
  { nom: "Insolence Productions", lien: "http://insolenceproductions.com/" },
  { nom: "Iris Films Entertainment", lien: "http://www.theirisgroup.eu/" },
  { nom: "Isola Mia Production" },
  { nom: "Iterlium" },
  { nom: "JewelLabs Pictures" },
  { nom: "K-Films Amerique", lien: "http://www.kfilmsamerique.com/" },
  { nom: "KG Productions", lien: "https://www.kgproductions.fr/" },
  { nom: "Koan Production", lien: "http://www.wbimages.be/index.php?id=8976&amp;tx_cfwbavmsearch_pi1%5Buid%5D=5074" },
  { nom: "Kwassa Films", lien: "http://kwassafilms.com/" },
  { nom: "L'Heure Bleue Production", lien: "https://www.bluehourfilms.fr/" },
  { nom: "La Boite à Songes", lien: "https://laboiteasonges.com/" },
  { nom: "La Cellule Prod", lien: "http://lacelluleproductions.com/" },
  { nom: "La Petite Reine", lien: "http://www.unifrance.org/annuaires/societe/309309/la-petite-reine-reine-sales" },
  { nom: "La Ruche Production", lien: "http://www.larucheproductions.com/" },
  { nom: "La Terre Tourne Production", lien: "https://www.facebook.com/laterretourne13/" },
  { nom: "Le Bout de Prod", lien: "http://boutdeprod.fr/" },
  { nom: "Légende Films", lien: "http://www.legende.fr/" },
  { nom: "Les Films D'Antoine", lien: "http://lesfilmsdantoine.com/" },
  { nom: "Les Films de Force Majeure", lien: "http://www.films-de-force-majeure.com/" },
  { nom: "Les Films de l'après-midi", lien: "http://www.films-am.com/socieacuteteacutecontact.html" },
  { nom: "Les Films de l'Etranger", lien: "https://www.lfetranger.fr/" },
  { nom: "Les films de la Bosse", lien: "http://www.unifrance.org/annuaires/societe/350483/les-films-de-la-bosse" },
  { nom: "Les Films de La Capitaine", lien: "https://www.facebook.com/Les-Films-de-la-Capitaine-657477287661811/" },
  { nom: "Les Films des 3 marches", lien: "http://www.unifrance.org/annuaires/societe/352818/les-films-des-3-marches" },
  { nom: "Les Films au Clair de Lune", lien: "http://www.filmsclairdelune.org/" },
  { nom: "Les Films du Clan", lien: "http://www.lesfilmsduclan.com/" },
  { nom: "Les Films du Cygne", lien: "http://www.swanfrance.com/lesfilmsducygne" },
  { nom: "Les Films du Réveillon", lien: "http://www.unifrance.org/annuaires/societe/308534/les-films-du-reveillon" },
  { nom: "Les Films du Tambour", lien: "https://www.facebook.com/Les-Films-du-Tambour-705810419539098/" },
  { nom: "Les Films Family Business", lien: "https://cinando.com/en/Company/les_films_family_business_92558/Detail" },
  { nom: "Les Jules", lien: "http://lesfilmsdejules.com/" },
  { nom: "Les Produits frais", lien: "http://www.lesproduitsfrais.com/" },
  { nom: "Les Toiles du Cosmos", lien: "https://www.lestoilesducosmos.fr/" },
  { nom: "Les Valseurs Production", lien: "http://lesvalseurs.com/" },
  { nom: "Life to Live Films", lien: "http://lifetolivefilms.com/about/" },
  { nom: "Louli Productions" },
  { nom: "Mad Films-Mi", lien: "https://www.facebook.com/mad.filmsmi" },
  { nom: "Madeleine Films", lien: "http://www.madeleinefilms.com/" },
  { nom: "Magnetic Films", lien: "https://www.magneticfilms.net/" },
  { nom: "Maintenant Films" },
  { nom: "Mandra Films", lien: "http://www.unifrance.org/annuaires/societe/353690/mandra-films" },
  { nom: "Media In Sync", lien: "http://www.media-insync.com/Productions.html" },
  { nom: "Mediterranea Films", lien: "http://www.unifrance.org/annuaires/societe/349610/mediterranea-films" },
  { nom: "Melocoton Films", lien: "http://melocotonfilms.com/" },
  { nom: "Mia Productions", lien: "http://www.miaproductions.fr/" },
  { nom: "Mica Films", lien: "https://www.mica-films.com/" },
  { nom: "Micalzo Films", lien: "http://micalzofilms.com/" },
  { nom: "Michael Productions Films" },
  { nom: "Mirror Films", lien: "http://www.mirrorfilms.com/site.php" },
  { nom: "Moli Films", lien: "http://www.unifrance.org/annuaires/societe/332824/milo-films" },
  { nom: "Mood Films", lien: "http://www.moodfilmsproduction.com/about/" },
  { nom: "Moon People Productions" },
  { nom: "Motivo Films", lien: "http://www.motivofilms.com/" },
  { nom: "Narwhal Productions", lien: "http://narwhal-productions.com/" },
  { nom: "Nofatego Productions", lien: "http://www.nofatego.com/production.html" },
  { nom: "Novak Prod", lien: "http://novakprod.be/" },
  { nom: "Octopolis", lien: "https://cinando.com/en/Company/octopolis_87833/Detail" },
  { nom: "Odgy Films", lien: "http://odgyfilms.com/" },
  { nom: "Outsider Films", lien: "http://www.unifrance.org/annuaires/societe/220746/outsider-productions" },
  { nom: "Palaviré Productions", lien: "http://www.palavire.com/" },
  { nom: "Palazzo Films", lien: "http://www.unifrance.org/annuaires/societe/350046/palazzo-films" },
  { nom: "Paprika Films", lien: "http://www.paprikafilms.fr/" },
  { nom: "Parmi Les lucioles Films", lien: "http://parmilesluciolesfilms.fr/films/" },
  { nom: "Petit Films", lien: "http://www.unifrance.org/annuaires/societe/348754/petit-film" },
  { nom: "Pianosano Films", lien: "http://pianosanofilms.fr/" },
  { nom: "Pixel Palette INC", lien: "http://www.pixelpaletteinc.com/" },
  { nom: "Play Prod", lien: "https://www.linkedin.com/company/3253609/" },
  { nom: "Plus de prod", lien: "http://www.plusdeprod.fr/" },
  { nom: "Possibles Media Inc", lien: "http://www.possiblesmedia.com/Profil_fr.htm" },
  { nom: "Prod du but" },
  { nom: "Productions Paprika", lien: "http://www.productionspaprika.ca/" },
  { nom: "Promenades Films", lien: "http://www.promenadesfilms.com/" },
  { nom: "Purple Rose Films", lien: "https://purplerose.fr/" },
  { nom: "Pyramide Production", lien: "http://pyramide-productions.com/" },
  { nom: "Quartett Productions", lien: "http://www.quartettproduction.com/fr/" },
  { nom: "Qui vive Prod", lien: "https://www.quivive.pro/" },
  { nom: "Rachmaninov Production" },
  { nom: "Renaissance Films", lien: "http://www.unifrance.org/annuaires/societe/88067/renaissance-films" },
  { nom: "Respiro Productions", lien: "http://www.respiroproductions.com/" },
  { nom: "Rien Ne Va plus" },
  { nom: "RockZeLine Production", lien: "http://rockzeline.com/" },
  { nom: "Romance Production", lien: "http://romanceproduction.fr/" },
  { nom: "Sanosi Productions", lien: "http://www.sanosi-productions.com/" },
  { nom: "Séquoia Films", lien: "http://www.unifrance.org/annuaires/societe/350368/sequoia-films" },
  { nom: "Sève Films", lien: "https://www.sevefilms.com/fr/accueil/" },
  { nom: "Silex Films", lien: "http://www.silexfilms.com/" },
  { nom: "Silversalt Films", lien: "http://www.silversaltfilms.in/" },
  { nom: "Simone Films" },
  { nom: "Six Pieds sur Terre Production", lien: "http://www.six-pieds-sur-terre.fr/" },
  { nom: "Skopia Films", lien: "https://www.skopiafilms.com/" },
  { nom: "Sombrero Films", lien: "https://www.facebook.com/sombrerofilms/" },
  { nom: "Stanoz Films", lien: "http://stanozfilms.com/" },
  { nom: "Stewball Films", lien: "https://cinando.com/en/Company/stewball_films_57079/Detail" },
  { nom: "Strutt Films", lien: "http://struttfilms.com/" },
  { nom: "SX Productions", lien: "http://www.sxproductions.fr/" },
  { nom: "TaboTabo Films", lien: "http://www.tabotabo.com/" },
  { nom: "Takami Productions", lien: "http://takami-productions.com/wip/" },
  { nom: "Take Five", lien: "http://www.take-five.be/" },
  { nom: "The Cup of Tea Production", lien: "http://www.unifrance.org/annuaires/societe/356440/the-cup-of-tea" },
  { nom: "The Film", lien: "http://www.thefilm.fr/?lang=fr_fr" },
  { nom: "The Steve Jaggi Company", lien: "https://www.stevejaggi.com/" },
  { nom: "To Be or not To Be films" },
  { nom: "Tokib Production", lien: "http://www.unifrance.org/annuaires/societe/349739/tokib-productions" },
  { nom: "Trois Brigands Production", lien: "https://www.facebook.com/troisbrigands/" },
  { nom: "TS Productions", lien: "https://www.facebook.com/tsproductionsts/" },
  { nom: "U Svom Filmu" },
  { nom: "UGC FILMS", lien: "http://www.unifrance.org/annuaires/societe/56058/ugc-images" },
  { nom: "Urban Films", lien: "http://www.urbanfilms.es/" },
  { nom: "Virginie Films", lien: "http://www.unifrance.org/annuaires/societe/353576/virginie-films" },
  { nom: "Wak Media" },
  { nom: "Zelila Films" },
  { nom: "Zorba Production", lien: "http://www.unifrance.org/annuaires/societe/346858/zorba-production" },
];

/**
 * Les étages de la Maison (16/10/2026) : chaque section de la page est une
 * pièce de la Maison, du rez-de-chaussée au dernier étage, avec sa photo
 * derrière les portes de l'ascenseur. L'ordre est celui de la page.
 * `titre` = le titre de la section ; `texte` = une phrase déjà écrite sur
 * la page (rien d'inventé), montrée à côté de l'ascenseur.
 */
export type EtageAssociation = {
  id: string;
  nom: string;
  titre: string;
  texte?: string;
  image: string;
  alt: string;
  /** Des affiches à la place de la photo : « Entrer » les range dans le cadre de droite. */
  affiches?: AfficheMaison[];
};

/**
 * Les affiches de la Maison des Scénaristes au Festival de Cannes, reprises
 * de « Nos affiches à Cannes » sur maisondesscenaristes.org (17/10/2026),
 * avec le nom de leur auteur tel qu'il y est écrit.
 */
export type AfficheMaison = { image: string; annee: number; auteur: string };

export const AFFICHES: AfficheMaison[] = [
  { image: "/association/affiches/2012.jpg", annee: 2012, auteur: "Anjaya" },
  { image: "/association/affiches/2013.jpg", annee: 2013, auteur: "Romain Ceccaldi" },
  { image: "/association/affiches/2014.jpg", annee: 2014, auteur: "Romain Ceccaldi" },
  { image: "/association/affiches/2015.jpg", annee: 2015, auteur: "Leila Haloui" },
  { image: "/association/affiches/2016.jpg", annee: 2016, auteur: "Eric Malacchina" },
  { image: "/association/affiches/2017.jpg", annee: 2017, auteur: "Roxanne Brennen" },
  { image: "/association/affiches/2018.jpg", annee: 2018, auteur: "Lola Penicaud" },
  { image: "/association/affiches/2019.jpg", annee: 2019, auteur: "Joséphine Rigon" },
];

export const ETAGES: EtageAssociation[] = [
  // Le rez-de-chaussée (Sarah, 17/10) : le titre « Notre histoire : 2012 - 2026 », les affiches de la Maison en photo.
  { id: "philosophie", nom: "Notre histoire", titre: "Notre histoire : 2012 - 2026", texte: PHILOSOPHIE[0], image: AFFICHES[0].image, alt: "Les affiches de la Maison des Scénaristes au Festival de Cannes", affiches: AFFICHES },
  // Étages 1 et 2 renommés par Sarah le 17/10.
  { id: "chiffres", nom: "Inauguration du 1er pavillon des Scénaristes au Festival de Cannes en 2012", titre: "Inauguration du 1er pavillon des Scénaristes au Festival de Cannes en 2012", image: "/association/rencontres/13.jpg", alt: "Les rencontres au Festival de Clermont-Ferrand" },
  { id: "histoire", nom: "2eme année à Cannes et la 1ere édition à Paris Courts Devant", titre: "2eme année à Cannes et la 1ere édition à Paris Courts Devant", texte: `${HISTOIRE[0].date} : ${HISTOIRE[0].texte}`, image: "/association/rencontres/02.jpg", alt: "Un rendez-vous au pavillon de la Maison des Scénaristes, Festival de Cannes" },
  { id: "films", nom: "Projets sélectionnés", titre: "Projets sélectionnés 2012-2026", image: "/association/films/les-bienheureux.jpg", alt: "« Les Bienheureux » de Sofia Djama à la Mostra de Venise" },
  { id: "wall-of-fame", nom: "Wall of Fame", titre: "Wall of Fame", image: "/association/films/you-will-die-at-twenty.jpg", alt: "« You Will Die at Twenty », prix à la Mostra de Venise" },
  { id: "rencontres", nom: "Rencontres Auteurs-Producteurs", titre: "Rencontres Auteurs-Producteurs à la Maison des Scénaristes", texte: "Festival de Cannes, Festival de Clermont-Ferrand, Festival Séries Mania et 360 Film Festival", image: "/association/rencontres/03.jpg", alt: "Une rencontre auteur-producteur au Festival de Cannes" },
  { id: "masterclass", nom: "Masterclass", titre: "Les Masterclass de la Maison des Scénaristes", texte: "À consommer sans modération !", image: "/association/rencontres/10.jpg", alt: "Une rencontre au Festival de Cannes, « Nuit Blanche du Scénario »" },
  { id: "presse", nom: "Ils parlent de nous", titre: "Ils parlent de nous...", image: "/association/rencontres/06.jpg", alt: "Une rencontre auteur-producteur au Festival de Cannes" },
  { id: "producteurs", nom: "Les Producteurs", titre: "Les Producteurs qui nous font confiance", image: "/association/rencontres/16.jpg", alt: "Les rencontres à Paris Courts Devant" },
  { id: "contact", nom: "Contact", titre: "Contact", texte: "Travaillons ensemble pour voir nos scripts sur les écrans !", image: "/association/rencontres/09.jpg", alt: "Une rencontre auteur-producteur au Festival de Cannes" },
];

/**
 * Où mène le logo d'un journal (18/12/2026, Sarah : « il faut directement
 * ouvrir l'article en entier ») : l'article chez le journal s'il est encore
 * en ligne ; sinon sa page à lui, /presse/<id>, avec le scan (« ne pas ouvrir
 * la page Ils parlent de nous ») ; sinon rien.
 */
export function destinationPresse(
  p: { article?: string; lien?: string },
  articles: { id: string; lien?: string; pages?: number }[],
): { href: string; dehors: boolean } | null {
  const fiche = p.article ? articles.find((a) => a.id === p.article) : undefined;
  const dehors = fiche?.lien ?? p.lien;
  if (dehors) return { href: dehors, dehors: true };
  if (fiche?.pages) return { href: `/presse/${fiche.id}`, dehors: false };
  if (fiche) return { href: `/presse#${fiche.id}`, dehors: false };
  return null;
}
