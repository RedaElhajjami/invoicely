// Tous les montants sont des entiers en centimes : jamais de float pour l'argent.

export function formatMoney(cents: number, currency = "EUR"): string {
  return new Intl.NumberFormat("fr-FR", { style: "currency", currency }).format(cents / 100);
}

/** "150,5" ou "150.50" -> 15050. Renvoie null si le format est invalide. */
export function parseMoney(input: string): number | null {
  const match = input.trim().replace(",", ".").match(/^(\d+)(?:\.(\d{1,2}))?$/);
  if (!match) return null;
  return Number(match[1]) * 100 + Number((match[2] ?? "").padEnd(2, "0"));
}

/** 15050 -> "150,50" (pour pré-remplir un champ) */
export function centsToInput(cents: number): string {
  return (cents / 100).toFixed(2).replace(".", ",");
}

/** "1,5" -> 150 (centièmes). null si invalide. */
export function parseQuantity(input: string): number | null {
  const match = input.trim().replace(",", ".").match(/^(\d+)(?:\.(\d{1,2}))?$/);
  if (!match) return null;
  return Number(match[1]) * 100 + Number((match[2] ?? "").padEnd(2, "0"));
}

/** Arrondi au plus proche, 0,5 vers le haut (comme le backend). */
function divRound(numerator: number, denominator: number): number {
  return Math.floor((numerator + denominator / 2) / denominator);
}

export function lineAmount(quantityHundredths: number, unitPrice: number): number {
  return divRound(quantityHundredths * unitPrice, 100);
}

export function computeTotals(amounts: number[], taxRate: number, discount: number) {
  const subtotal = amounts.reduce((sum, a) => sum + a, 0);
  const taxable = Math.max(subtotal - discount, 0);
  const tax = divRound(taxable * taxRate, 10000);
  return { subtotal, tax, total: taxable + tax };
}
