/**
 * Text someone else wrote, made fit to store: no NUL (Postgres refuses it), no longer than `max`,
 * and never cut through a character that takes two units.
 */
export function clip(text: string, max: number): string {
  const clean = text.replaceAll('\0', '').trim()
  if (clean.length <= max) return clean
  return `${clean.slice(0, max - 1).replace(/[\uD800-\uDBFF]$/, '')}…`
}
