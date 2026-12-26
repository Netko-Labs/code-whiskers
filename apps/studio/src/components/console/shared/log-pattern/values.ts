/**
 * What grouping writes in place of the parts that vary, and what each one stands for. A map, because
 * the text between them is looked up here too, and an object would answer to `constructor`.
 */
export const PLACEHOLDER_WORDS = new Map([
  ['<n>', 'a number'],
  ['<id>', 'an id'],
  ['<hex>', 'a hex id'],
  ['<uuid>', 'a UUID'],
  ['<str>', 'quoted text'],
  ['<time>', 'a time'],
  ['<email>', 'an email address'],
])

/** Shorter than this and a search would match half of the log. */
export const MIN_LITERAL = 3

/** The title of lines that carry nothing but their attributes. */
export const WORDLESS_LINES = 'Log lines without a message'
