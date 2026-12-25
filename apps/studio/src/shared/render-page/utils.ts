/** What a person reads of a page, without the markup: a line for each piece of text. */
export const wordsOf = (html: string): string =>
  html
    .replace(/<style.*?<\/style>/g, '')
    .replace(/<[^>]+>/g, '\n')
    .replace(/\n+/g, '\n')

/** The same as running text: code stands inside its sentence. */
export const proseOf = (html: string): string =>
  html
    .replace(/<\/?code[^>]*>/g, '')
    .replace(/<[^>]*>/g, ' ')
    .replace(/&#x27;/g, "'")
    .replace(/&quot;/g, '"')
    .replace(/&amp;/g, '&')
    .replace(/\s+/g, ' ')
    .trim()
