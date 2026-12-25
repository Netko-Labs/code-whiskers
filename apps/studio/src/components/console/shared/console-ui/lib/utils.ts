/** Whiskers never pushes: it answers with a change that a person commits. */
export const fixHint = (botHandle: string): string =>
  `Reply @${botHandle} fix on the inline comment for a suggestion you can commit`

/** Whole characters: half of an emoji is drawn as a broken one. */
export const initialsOf = (name: string, letters: number): string =>
  name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, letters)
    .map((part) => [...part][0])
    .join('')
    .toUpperCase()
