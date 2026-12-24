/** What grouping writes in place of the parts that vary, and what each one stands for. */
export const PLACEHOLDER_WORDS: Record<string, string> = {
  '<n>': 'a number',
  '<id>': 'an id',
  '<hex>': 'a hex id',
  '<uuid>': 'a UUID',
  '<str>': 'quoted text',
  '<time>': 'a time',
  '<email>': 'an email address',
}

/** Shorter than this and a search would match half of the log. */
export const MIN_LITERAL = 3
