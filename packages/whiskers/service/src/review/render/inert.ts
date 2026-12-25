const COMMIT_FENCE = /(?<![`~])([`~]{3,}[ \t]*)suggestion\b/gi

/** Blocks and spans of code, and addresses: GitHub takes them as they are. */
const LEFT_ALONE = [
  /(?<=^|\n)[ \t>]*(?<fence>`{3,}|~{3,})[\s\S]*?(?:\n[ \t>]*\k<fence>[`~]*(?=[ \t]*(?:\n|$))|$)/,
  /(?<!`)(?<ticks>`+)(?!`)(?:(?!\n\s*\n)[\s\S])*?[^`]\k<ticks>(?!`)/,
  /https?:\/\/[^\s<>)\]]+/,
]
const PERSON = /(?<![\w/`@.-])@[A-Za-z\d][\w-]*(?:\/[\w.-]*\w)*(?:\([^()\s`]*\))?(?![\w`-])/
const BOLD = /(?<![\w`])__[A-Za-z]\w*__(?![\w`])/
const ATTRIBUTE = /\s+[A-Za-z_:][\w.:-]*(?:\s*=\s*(?:"[^"\n`]*"|'[^'\n`]*'|[^\s"'=<>`]+))?/
const TAGS = [
  /<!--(?:[^<\n`]*?-->)?/,
  /<![A-Za-z][^<>\n`]*>/,
  /<\?\w+(?:[^<>\n`]*\?>)?/,
  /<\/[A-Za-z][\w-]*\s*>/,
  new RegExp(`<[A-Za-z][\\w-]*(?:${ATTRIBUTE.source})*\\s*/?>`),
]

const anyOf = (patterns: RegExp[]) => patterns.map(({ source }) => source).join('|')
/** `Promise<void>` whole, and not only its tag. */
const HTML = new RegExp(`(?<![\\w.$\`])[\\w.$]*(?:${anyOf(TAGS)})(?!\`)`)
const READ_BY_GITHUB = new RegExp(`${anyOf(LEFT_ALONE)}|(${anyOf([PERSON, BOLD, HTML])})`, 'g')

/**
 * A model's words for a comment, with nothing left in them for GitHub to act on. It offers a fence
 * named `suggestion` as a commit over its lines, tells whoever is called `param` of an `@param`,
 * drops the `<T>` out of a sentence and prints `__init__` bold. All but the first are set as code.
 */
export function inert(text: string): string {
  return text
    .replace(COMMIT_FENCE, '$1')
    .replace(READ_BY_GITHUB, (whole: string, _fence?: string, _ticks?: string, code?: string) =>
      code ? `\`${code}\`` : whole,
    )
}
