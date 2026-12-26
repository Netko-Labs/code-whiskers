import type { DiffHunk, DiffLine, DiffSection } from './types'

// A line of a diff ends at \n alone. `^` with the m flag also matches after \r and U+2028, which
// code may hold, and the rest of that line would pass for a header.
const SECTION_START = /(?<![^\n])(?=diff --git )/
const HUNK_START = /(?<![^\n])(?=@@ )/
const HUNK_HEADER = /^@@ -(\d+)(?:,(\d+))? \+(\d+)(?:,(\d+))? @@(.*)$/s
// Each is for one line of a header; git puts a name in quotes that it cannot write as it is, and
// ends one with a space in it with a tab.
const NEW_SIDE = /^\+\+\+ (?:b\/(?<name>.+?)|"b\/(?<quoted>.+)")\t?$/s
const OLD_SIDE = /^--- (?:a\/(?<name>.+?)|"a\/(?<quoted>.+)")\t?$/s
const RENAMED_TO = /^rename to (?:"(?<quoted>.+)"|(?<name>.+))$/s
const RENAMED_FROM = /^rename from (?:"(?<quoted>.+)"|(?<name>.+))$/s
const FIRST_LINE = /^diff --git .+ (?:b\/(?<name>.+)|"b\/(?<quoted>.+)")$/s
const QUOTED_PATH = /"((?:[^"\\]|\\.)*)"/g
// Without quotes a line break would start another line, and a tab at the end pass for git's own.
const NEEDS_NO_QUOTES = /^(?:[^\\]|\\t(?!$)|\\[^nrt])*$/s
const BROKEN_NAME = /^(?:\+\+\+|rename to) "(?:[^\\]|\\[^nr])*\\[nr]/s
const ESCAPED = /\\([0-7]{3}|["\\abtvf])/g
const LETTERS: Readonly<Record<string, string>> = {
  a: '\x07',
  b: '\b',
  t: '\t',
  v: '\v',
  f: '\f',
}

/** A unified diff cut on file boundaries. */
export function sectionsOf(diff: string): string[] {
  return diff.split(SECTION_START).filter((section) => section.trim().length > 0)
}

function headerOf(section: string): string {
  const at = section.search(HUNK_START)
  return at < 0 ? section : section.slice(0, at)
}

export function readSection(section: string): DiffSection {
  const header = headerOf(section)
  const hunks = section.slice(header.length).split(HUNK_START)
  return { header, hunks: hunks.filter(Boolean) }
}

/** A name as it was before git quoted it, but on one line: a line break in it stays a `\n`. */
function unquoted(quoted: string): string {
  const bytes = Buffer.from(quoted)
    .toString('latin1')
    .replace(ESCAPED, (_, code: string) =>
      code.length === 3 ? String.fromCharCode(Number.parseInt(code, 8)) : (LETTERS[code] ?? code),
    )
  return Buffer.from(bytes, 'latin1').toString('utf8')
}

/** The name the first of `patterns` finds that finds any. */
function nameIn(section: string, patterns: RegExp[]): string | undefined {
  const lines = headerOf(section).split('\n')
  for (const pattern of patterns) {
    for (const line of lines) {
      const { name, quoted } = pattern.exec(line)?.groups ?? {}
      if (name) return name
      if (quoted) return unquoted(quoted)
    }
  }
  return undefined
}

/** The file's name at the head, or its last one when the diff deletes it. */
export function pathOf(section: string): string {
  return nameIn(section, [NEW_SIDE, RENAMED_TO, OLD_SIDE, FIRST_LINE]) ?? 'a file without a name'
}

/** Each once: one that becomes a link, or stops being one, has a section for either. */
export const filesIn = (diff: string): string[] => [...new Set(sectionsOf(diff).map(pathOf))]

/** The name the file had on the old side of the diff. */
export function oldPathOf(section: string): string {
  return nameIn(section, [OLD_SIDE, RENAMED_FROM]) ?? pathOf(section)
}

/** Whether git had to quote the name, so that another diff may write the same one otherwise. */
export function isNameQuoted(section: string): boolean {
  return section.split('\n', 1)[0]?.includes('"') ?? false
}

/** Whether a line break in the file's name makes `pathOf` call it otherwise than GitHub does. */
export function isNameBroken(section: string): boolean {
  return headerOf(section)
    .split('\n')
    .some((line) => BROKEN_NAME.test(line))
}

export function isDeletion(header: string): boolean {
  return header
    .split('\n')
    .some((line) => line.startsWith('deleted file mode ') || line === '+++ /dev/null')
}

export function isAddition(header: string): boolean {
  return header
    .split('\n')
    .some((line) => line.startsWith('new file mode ') || line === '--- /dev/null')
}

/** With a count of 0 git names the line before, not the first one. */
function firstLine(start: string | undefined, count: string | undefined): number {
  return Number(start) + (count === '0' ? 1 : 0)
}

function signOf(text: string): DiffLine['sign'] {
  return text[0] === '+' || text[0] === '-' ? text[0] : ' '
}

export function readHunk(hunk: string): DiffHunk | null {
  const [head = '', ...body] = hunk.split('\n')
  const range = HUNK_HEADER.exec(head)
  if (!range) return null
  if (body.at(-1) === '') body.pop()
  let oldLine = firstLine(range[1], range[2])
  let newLine = firstLine(range[3], range[4])
  const lines: DiffLine[] = []
  for (const text of body) {
    const last = lines.at(-1)
    // `\ No newline at end of file` belongs to the line above it.
    if (text.startsWith('\\') && last) {
      last.text += `\n${text}`
      continue
    }
    const sign = signOf(text)
    lines.push({ text, sign, oldLine, newLine })
    if (sign !== '+') oldLine += 1
    if (sign !== '-') newLine += 1
  }
  return { heading: range[5] ?? '', lines }
}

/** The lines a section shows, of both sides. */
export function linesOf(section: string): DiffLine[] {
  return readSection(section).hunks.flatMap((hunk) => readHunk(hunk)?.lines ?? [])
}

export function renderHunk({ heading, lines }: DiffHunk): string {
  const [first] = lines
  if (!first) return ''
  const oldCount = lines.filter((line) => line.sign !== '+').length
  const newCount = lines.filter((line) => line.sign !== '-').length
  const range = (start: number, count: number) => `${count === 0 ? start - 1 : start},${count}`
  const head = `@@ -${range(first.oldLine, oldCount)} +${range(first.newLine, newCount)} @@${heading}`
  return `${[head, ...lines.map((line) => line.text)].join('\n')}\n`
}

/**
 * git writes a name with other than ASCII in it as `"b/gu\303\255a.md"`. Findings, comments and
 * the console all use the name itself, so the diff does too.
 */
export function withPlainPaths(diff: string): string {
  if (!/^(?:diff --git|---|\+\+\+|rename from|rename to) .*"/m.test(diff)) return diff
  return sectionsOf(diff)
    .map((section) => {
      const { header, hunks } = readSection(section)
      const plain = header.replace(QUOTED_PATH, (quoted: string, name: string) =>
        NEEDS_NO_QUOTES.test(name) ? unquoted(name) : quoted,
      )
      return plain + hunks.join('')
    })
    .join('')
}
