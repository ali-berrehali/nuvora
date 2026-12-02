/**
 * Format a major-unit amount as a USD string, e.g. `49.99` -> `"$49.99"`.
 * Amounts are rounded to two decimals.
 */
export function formatUsdAmount(amount: number): string {
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
  }).format(Math.round(amount * 100) / 100)
}

/**
 * Round a major-unit amount to whole cents to avoid float drift in
 * totals (e.g. `0.1 + 0.2`).
 */
export function roundToCents(amount: number): number {
  return Math.round(amount * 100) / 100
}
