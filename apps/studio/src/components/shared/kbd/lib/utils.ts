import { KEY_LABELS, MAC_KEY_LABELS } from './values'

export function keyLabel(key: string, isMac: boolean): string {
  const name = key.toLowerCase()
  return (isMac ? MAC_KEY_LABELS[name] : undefined) ?? KEY_LABELS[name] ?? key.toUpperCase()
}

/**
 * Matches `mod+k`-style combos against a keydown, so callers never re-implement modifier logic. Alt
 * counts for letters and named keys: a sign like `[` takes Option on many keyboards.
 */
export function isCombo(event: KeyboardEvent, combo: string): boolean {
  const parts = combo.toLowerCase().split('+')
  const key = parts.at(-1) ?? ''
  const wantsMod = parts.includes('mod')
  const hasMod = event.metaKey || event.ctrlKey
  const isSign = /^\W$/.test(key)
  return (
    event.key.toLowerCase() === key &&
    wantsMod === hasMod &&
    parts.includes('shift') === event.shiftKey &&
    (isSign || parts.includes('alt') === event.altKey)
  )
}
