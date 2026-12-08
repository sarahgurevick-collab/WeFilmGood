/**
 * Un montant en euros comme on l'écrit en français : « 25 », « 12,50 »
 * (le Pack de 5 soleils d'un adhérent vaut 12,50 € depuis le 08/12/2026).
 */
export function euros(montant: number): string {
  return Number.isInteger(montant) ? String(montant) : montant.toFixed(2).replace(".", ",");
}
