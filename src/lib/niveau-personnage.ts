/**
 * Le curseur d'une fiche personnage, de 1 à 5 (01/01/2027, Sarah : « un curseur »,
 * « cela motiverait les auteurs à correctement compléter leur fiche personnage »,
 * aperçu validé : « Oui, code-le »). Un niveau par élément rempli. Il informe le
 * comédien avant qu'il paie ; il n'empêche rien.
 */
export type PersonnagePourNiveau = {
  photo_path?: string | null;
  gender?: string | null;
  age_range?: string | null;
  age_tranche?: string | null;
  biography?: string | null;
  taille?: string | null;
  corpulence?: string | null;
  cheveux_couleur?: string | null;
  yeux?: string | null;
  allure?: string | null;
  origine?: string | null;
};

/** Ce que le curseur lit dans la table, en plus de la carte. */
export const COLONNES_NIVEAU = "photo_path, gender, age_range, age_tranche, biography, taille, corpulence, cheveux_couleur, yeux, allure, origine";

export type CritereNiveau = { libelle: string; rempli: boolean };

export function criteresDuPersonnage(p: PersonnagePourNiveau): CritereNiveau[] {
  const bio = (p.biography ?? "").trim().length;
  const physique = [p.taille, p.corpulence, p.cheveux_couleur, p.yeux, p.allure, p.origine].filter((x) => (x ?? "").trim()).length;
  return [
    { libelle: "Une photo", rempli: Boolean(p.photo_path) },
    { libelle: "Son âge et son genre", rempli: Boolean(p.gender && (p.age_range || p.age_tranche)) },
    { libelle: "Quelques lignes de biographie", rempli: bio > 0 },
    { libelle: "Une biographie de 300 caractères", rempli: bio >= 300 },
    { libelle: "Sa description physique", rempli: physique >= 3 },
  ];
}

/** De 0 (fiche vide) à 5. */
export const niveauDuPersonnage = (p: PersonnagePourNiveau) => criteresDuPersonnage(p).filter((c) => c.rempli).length;
