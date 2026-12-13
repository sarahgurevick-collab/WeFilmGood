/**
 * Les textes de la page CinéVibe du Menu, tous ici pour être relus d'un
 * coup. PROPOSITIONS : à faire valider par Sarah avant la mise en ligne
 * (aucun libellé nouveau en ligne sans son accord).
 */
export const TEXTES = {
  titre: "CinéVibe",
  introVisiteur:
    "Réponds aux questions « si j'étais… » : nous cherchons le profil de la plateforme dont les réponses ressemblent le plus aux tiennes.",
  boutonVisiteur: "Enregistrer tes réponses",
  trop_peu: "Réponds à au moins 12 questions pour que nous puissions chercher ton meilleur match.",

  resultatTitre: "Ton meilleur match",
  resultatPoids: (communes: number, comparees: number) =>
    `${communes} réponses identiques sur ${comparees} questions`,
  aucunMatch: "Nous n'avons pas encore trouvé de profil à rapprocher de tes réponses. Reviens bientôt.",

  emailExplication:
    "Tes réponses sont mémorisées. Renseigne ton adresse email et clique sur le lien magique qui t'emmènera vers ton Match.",
  // « Êtes-vous du métier ? » : Non = adresse email seulement (CinéFan),
  // Oui = l'inscription habituelle.
  questionMetier: "Es-tu cinéaste ?",
  questionMetierPrecision: "Auteur, producteur, comédien, réalisateur, compositeur…",
  reponsesMemorisees: "Tes réponses sont mémorisées.",
  reponseOui: "Oui",
  reponseNon: "Non",
  changerReponse: "← Changer de réponse",
  metierExplication:
    "Tes réponses sont mémorisées. Crée ton profil et clique sur le lien magique qui t'emmènera vers ton Match.",
  metierBouton: "Créer mon profil",
  champPrenom: "Prénom",
  champNom: "Nom",
  completerProfil: "Pour apparaître dans les Matchs des autres membres, complète ton profil.",
  completerProfilLien: "Compléter mon profil",
  emailChamp: "Adresse email",
  emailBouton: "Découvrir mon Match",
  emailEnvoye: (email: string) =>
    `Un email vient d'être envoyé à ${email}. Clique sur le lien qu'il contient : tu découvriras ton Match.`,
  emailRien: "Rien reçu après quelques minutes ? Regarde dans les indésirables ou les notifications.",
  emailInvalide: "Cette adresse email n'est pas valide.",

  // Le nom : un profil complet ET une adhésion (ou des soleils, pas encore en vente).
  nomReserve: "Pour connaître son nom, il faut un profil complet et une adhésion.",
  nomProfilIncomplet: "Complète ton profil pour connaître son nom.",
  voirProfilIncomplet: "Compléter mon profil",
  // La bulle d'arrivée (validée par Sarah le 16/11) ; suivie de la liste de ce qui manque.
  bulleProfilIncomplet:
    "Ton adhésion est active. Pour voir le nom et la photo de ton match, il reste à compléter ton profil :",
  voirAdhesion: "Découvrir l'adhésion",
  voirProfil: "Voir son profil",
  // La seconde phrase seulement s'il reste des questions vides (13/12, Sarah).
  reponsesVerrouillees: (toutRepondu: boolean) =>
    "Tes réponses sont mémorisées : elles ne se modifient plus." +
    (toutRepondu ? "" : " Tu peux répondre aux questions restées vides."),
  // Moins de 12 réponses : enregistrées, mais pas encore de match.
  aucuneReponse: "Aucune réponse n'est enregistrée. Réponds à au moins 12 questions pour découvrir ton meilleur match.",
  peuDeReponses: (n: number, manque: number) =>
    `Tes ${n} réponse${n > 1 ? "s sont enregistrées" : " est enregistrée"}. Réponds à au moins 12 questions pour découvrir ton meilleur match : il t'en manque ${manque}.`,
  retourBienvenue: "Bienvenue ! Tes réponses sont enregistrées.",
};
