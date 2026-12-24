import type { DiffHunk, DiffLine, DiffSection } from './types'

// A line of a diff ends at \n alone. `^` with the m flag also matches after \r and U+2028, which
// code may hold, and the rest of that line would pass for a header.
const SECTION_START = /(?<![^\n])(?=diff --git )/
const HUNK_START = /(?<![^\n])(?=@@ )/
const HUNK_HEADER = /^@@ -(\d+)(?:,(\d+))? \+(\d+)(?:,(\d+))? @@(.*)$/s
// Each is for one line of a header; git puts a name in quotes that it cannot write as it is.
const NEW_SIDE = /^\+\+\+ (?:b\/(.+?)\t?|"b\/(.+)")$/s
const OLD_SIDE = /^--- (?:a\/(.+?)\t?|"a\/(.+)")$/s
const RENAMED_TO = /^rename to (?:"(.+)"|(.+))$/s
const RENAMED_FROM = /^rename from (?:"(.+)"|(.+))$/s
const FIRST_LINE = /^diff --git .+ (?:b\/(.+)|"b\/(.+)")$/s
const QUOTED_PATH = /"((?:[^"\\]|\\.)*)"/g
const PLAIN_ESCAPES = /^(?:[^\\]|\\[0-7]{3}|\\["\\])*$/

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

/** The name the first of `patterns` finds that finds any. */
function nameIn(section: string, patterns: RegExp[]): string | undefined {
  const lines = headerOf(section).split('\n')
  for (const pattern of patterns) {
    for (const line of lines) {
      const [, name, other] = pattern.exec(line) ?? []
      if (name ?? other) return name ?? other
    }
  }
  return undefined
}

/** The file's name at the head, or its last one when the diff deletes it. */
export function pathOf(section: string): string {
  return nameIn(section, [NEW_SIDE, RENAMED_TO, OLD_SIDE, FIRST_LINE]) ?? 'a file without a name'
}

/** The name the file had on the old side of the diff. */
export function oldPathOf(section: string): string {
  return nameIn(section, [OLD_SIDE, RENAMED_FROM]) ?? pathOf(section)
}

/** Whether git had to quote the name, so that another diff may write the same one otherwise. */
export function isNameQuoted(section: string): boolean {
  return section.split('\n', 1)[0]?.includes('"') ?? false
}

export function isDeletion(header: string): boolean {
  return header
    .split('\n')
    .some((line) => line.startsWith('deleted file mode ') || line === '+++ /dev/null')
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

export function renderHunk({ heading, lines }: DiffHunk): string {
  const [first] = lines
  if (!first) return ''
  const oldCount = lines.filter((line) => line.sign !== '+').length
  const newCount = lines.filter((line) => line.sign !== '-').length
  const range = (start: number, count: number) => `${count === 0 ? start - 1 : start},${count}`
  const head = `@@ -${range(first.oldLine, oldCount)} +${range(first.newLine, newCount)} @@${heading}`
  return `${[head, ...lines.map((line) => line.text)].join('\n')}\n`
}

function unquoted(name: string): string {
  const bytes = name.replace(/\\([0-7]{3}|["\\])/g, (_, code: string) =>
    code.length === 3 ? String.fromCharCode(Number.parseInt(code, 8)) : code,
  )
  return Buffer.from(bytes, 'latin1').toString('utf8')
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
        PLAIN_ESCAPES.test(name) ? unquoted(name) : quoted,
      )
      return plain + hunks.join('')
    })
    .join('')
}
