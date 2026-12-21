// La satisfaction des auteurs sur une fiche de lecture : de une à cinq
// étoiles, comme sur WFG 1 (Sarah, 14/12/2026). Remplace le cercle à quatre
// couleurs du 21/11, lui-même à la place des cinq emojis du 04/11.
export const NOTES_SATISFACTION = [1, 2, 3, 4, 5] as const;

/** Une note de 1 à 5, ou rien (WFG 1 écrit 0 quand il n'y a pas de note). */
export function noteSatisfaction(note: number | null | undefined): number | null {
  return note && Number.isInteger(note) && note >= 1 && note <= 5 ? note : null;
}

/**
 * La note retenue pour les lecteurs et l'administration (21/12/2026,
 * Sarah) : un auteur qui ne note pas est content, il ne remplit que s'il ne
 * l'est pas. Une fiche livrée sans note compte donc pour 5 ; une fiche pas
 * encore livrée reste sans note. L'auteur, lui, voit toujours sa roue vide.
 */
export function noteRetenue(note: number | null | undefined, livree: boolean): number | null {
  return noteSatisfaction(note) ?? (livree ? 5 : null);
}
