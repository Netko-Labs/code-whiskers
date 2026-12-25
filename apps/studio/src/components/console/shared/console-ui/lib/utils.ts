/** Whiskers never pushes: it answers with a change that a person commits. */
export const fixHint = (botHandle: string): string =>
  `Reply @${botHandle} fix on the inline comment for a suggestion you can commit`
