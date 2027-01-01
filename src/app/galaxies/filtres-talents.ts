/**
 * Les filtres de l'onglet « Talents » des Galaxies (01/01/2027, Sarah) :
 * trois menus, tous facultatifs, un seul choix par menu, portés par
 * l'adresse de la page (?voir=talents&metier=…&pays=…&langue=…).
 */
export type FamilleTalent = "metier" | "pays" | "langue";

export type FiltresTalents = Record<FamilleTalent, string | null>;

export const FAMILLES_TALENT: FamilleTalent[] = ["metier", "pays", "langue"];

export const AUCUN_TALENT: FiltresTalents = { metier: null, pays: null, langue: null };

// La forme attendue de chaque valeur : l'adresse et les appels du navigateur ne sont pas sûrs.
const FORME: Record<FamilleTalent, RegExp> = {
  metier: /^[a-z0-9_]{1,40}$/,
  pays: /^[A-Z]{2}$/,
  langue: /^[a-z]{2,3}$/,
};

export function lireFiltresTalents(params: Record<string, unknown> | null | undefined): FiltresTalents {
  const lire = (famille: FamilleTalent) => {
    const v = params?.[famille];
    const s = Array.isArray(v) ? v[0] : v;
    return typeof s === "string" && FORME[famille].test(s) ? s : null;
  };
  return { metier: lire("metier"), pays: lire("pays"), langue: lire("langue") };
}

export function nombreDeFiltresTalents(f: FiltresTalents) {
  return FAMILLES_TALENT.filter((c) => f[c]).length;
}

/** « /galaxies?voir=talents&metier=compositeur » */
export function adresseTalents(f: FiltresTalents) {
  const p = new URLSearchParams({ voir: "talents" });
  for (const c of FAMILLES_TALENT) if (f[c]) p.set(c, f[c] as string);
  return `/galaxies?${p.toString()}`;
}

/** Les mêmes filtres, sous la forme attendue par la fonction galaxie_talents. */
export function parametresRpcTalents(f: FiltresTalents) {
  return { p_metier: f.metier, p_pays: f.pays, p_langue: f.langue };
}

/** Les choix de chaque menu : ceux qu'au moins un talent de la galaxie porte. */
export type ChoixTalents = Record<FamilleTalent, { valeur: string; libelle: string }[]>;
