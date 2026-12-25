/** What a person reads of a page, without the markup: a line for each piece of text. */
export const wordsOf = (html: string): string =>
  html
    .replace(/<style.*?<\/style>/g, '')
    .replace(/<[^>]+>/g, '\n')
    .replace(/\n+/g, '\n')
