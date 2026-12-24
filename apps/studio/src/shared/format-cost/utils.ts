/** US dollars. Less than a cent keeps two digits that say something: `$1.20`, `$0.03`, `$0.0042`. */
export function formatCost(usd: number): string {
  const precision = usd < 0.01 ? { maximumSignificantDigits: 2 } : { maximumFractionDigits: 2 }
  return usd.toLocaleString('en-US', { style: 'currency', currency: 'USD', ...precision })
}
