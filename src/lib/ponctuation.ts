/**
 * Colle la ponctuation double à son mot : l'espace qui précède « ! », « ? »,
 * « : », « ; » et « » », et celle qui suit « « », deviennent insécables. Sans
 * cela, un « ! » pouvait se retrouver seul à la ligne (18/12/2026, Sarah, sur
 * un témoignage).
 */
export function ponctuationCollee(texte: string): string {
  return texte.replace(/[ \t]+([!?:;»])/g, "\u00a0$1").replace(/«[ \t]+/g, "«\u00a0");
}
