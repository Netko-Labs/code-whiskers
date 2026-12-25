import type { ShownLine } from '../types'

/** What runs over several lines, and how it ends. Globs and routes have a `/*` in them as well. */
const OPENS = /(?<![^\s({,;>])(?:\/\*|<!--)|"""|'''/g
const CLOSES = new Map([
  ['/*', '*/'],
  ['<!--', '-->'],
  ['"""', '"""'],
  ["'''", "'''"],
])
/** `#` opens a comment in some languages and a directive, an attribute or a selector in others. */
const LINE_COMMENT =
  /^(?:\*(?:[\s/]|$)|#(?!\[|!|(?:include|define|undef|if|ifn?def|else|elif|endif|pragma|error|region|endregion)\b)).*|(?:^|\s)(?:\/\/|#\s|--\s).*/
const HASH_IS_NO_COMMENT = /\.(?:css|scss|sass|less)$/i
const SLASHES_DIVIDE = /\.pyi?$/i
/** A `#` is a heading there, and a `*` a bullet. */
const PROSE = /\.mdx?$/i

function withoutLineComment(code: string, file: string): string {
  const comment = PROSE.test(file) ? null : LINE_COMMENT.exec(code)
  if (!comment) return code
  const opener = comment[0].trimStart()
  const isCode =
    (opener.startsWith('#') && HASH_IS_NO_COMMENT.test(file)) ||
    (opener.startsWith('//') && SLASHES_DIVIDE.test(file))
  return isCode ? code : code.slice(0, comment.index)
}

/** The last place each ending stands at: what opens after it is never closed, so it is no comment. */
function lastEndings(lines: ShownLine[]): Map<string, { at: number; column: number }> {
  return new Map(
    [...CLOSES].map(([opener, ending]) => {
      const at = lines.findLastIndex(({ text }) => text.includes(ending))
      return [opener, { at, column: lines[at]?.text.lastIndexOf(ending) ?? -1 }]
    }),
  )
}

/**
 * The lines of a file that are code, without what is said about it on them. Text in triple quotes
 * describes code at the top of a file or a function; anywhere else it is a value.
 */
export function codeLines(lines: ShownLine[], file: string): ShownLine[] {
  const kept: ShownLine[] = []
  const endings = lastEndings(lines)
  let block: { ending: string; isCode: boolean } | null = null
  for (const [at, { number, text }] of lines.entries()) {
    const code: string[] = []
    let from = 0
    while (from < text.length) {
      if (block) {
        const end = text.indexOf(block.ending, from)
        const to = end < 0 ? text.length : end + block.ending.length
        if (block.isCode) code.push(text.slice(from, to))
        if (end >= 0) block = null
        from = to
        continue
      }
      OPENS.lastIndex = from
      const opened = OPENS.exec(text)
      const until = opened?.index ?? text.length
      const before = withoutLineComment(text.slice(from, until), file)
      if (before.trim()) code.push(before)
      if (!opened || before.length < until - from) break
      const [opener] = opened
      const ending = CLOSES.get(opener) ?? opener
      const last = endings.get(opener)
      from = until + opener.length
      const isClosed = last && (last.at > at || (last.at === at && last.column >= from))
      const isValue =
        opener === ending && (code.length > 0 || !/(?:^|:)$/.test(kept.at(-1)?.text ?? ''))
      if (isClosed) block = { ending, isCode: isValue }
      if (isValue || !isClosed) code.push(opener)
    }
    const kind = code.join('').trim()
    if (kind) kept.push({ number, text: kind })
  }
  return kept
}
