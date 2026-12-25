/** "tax" begins a word in "failed (tax-service)" and none in "SyntaxError". */
const beginsWord = (text: string, part: string): boolean =>
  text.startsWith(part) ||
  [' ', '(', '/', '-', '#', '"', "'"].some((before) => text.includes(before + part))

/**
 * How well an entry fits what was typed, its name first and then whatever else it goes by: 0 leaves
 * it out. Every word has to be there, or half the console would match any five letters.
 */
export function matchOf(query: string, [label = '', ...rest]: string[]): number {
  const wanted = query.trim().toLowerCase()
  if (!wanted) return 1
  const name = label.toLowerCase()
  if (name.startsWith(wanted)) return 1
  const parts = wanted.split(/\s+/)
  if (parts.every((part) => beginsWord(name, part))) return 0.8
  const text = [name, ...rest].join(' ').toLowerCase()
  if (!parts.every((part) => text.includes(part))) return 0
  return parts.every((part) => beginsWord(text, part)) ? 0.6 : 0.4
}
