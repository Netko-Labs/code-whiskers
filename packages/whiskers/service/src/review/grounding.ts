import type { LlmFinding } from '@code-whiskers/whiskers-domain'
import { isAddition, isDeletion, linesOf, pathOf, readSection, sectionsOf } from './chunk'
import { redact } from './providers/agent'
import type { GroundedFindings, ShownLine } from './types'

const MAX_MANIFEST_FILES = 150
// A quote may run past a shown line, but only a substantial one — `}` is inside everything.
const MIN_CONTAINED_CHARS = 12
const LINE_WINDOW = 6
// More than anybody writes in a line of code; a data file can be one line.
const MAX_QUOTED_CHARS = 500
const MAX_TITLE_CHARS = 160

function squash(text: string): string {
  return text.replace(/\s+/g, ' ').trim()
}

/** Every line of a file that says something, with its number. */
export function sourceLines(source: string): ShownLine[] {
  return source.split('\n').flatMap((line, at) => {
    const text = squash(line)
    return text ? [{ number: at + 1, text }] : []
  })
}

/** Every line the new side of each file shows in this slice, with its new-side number. */
export function newSideLines(diff: string): Map<string, ShownLine[]> {
  const files = new Map<string, ShownLine[]>()
  for (const section of sectionsOf(diff)) {
    if (isDeletion(readSection(section).header)) continue
    const lines = files.get(pathOf(section)) ?? []
    for (const { text, sign, newLine } of linesOf(section)) {
      if (sign === '-') continue
      // git's `\ No newline at end of file` is part of the line it is about, and can be quoted too.
      for (const part of text.split('\n').map((line) => squash(line.slice(1)))) {
        if (part) lines.push({ number: newLine, text: part })
      }
    }
    files.set(pathOf(section), lines)
  }
  return files
}

function overlaps(shown: string, quoted: string): boolean {
  return shown.includes(quoted) || (shown.length >= MIN_CONTAINED_CHARS && quoted.includes(shown))
}

/** An agentic reviewer's quote arrives with its tokens masked. */
const isQuoteOf = (shown: string, quoted: string, isIn: typeof overlaps) =>
  isIn(shown, quoted) || isIn(redact(shown), quoted)

const asEvidence = (line: string) => redact(line).slice(0, MAX_QUOTED_CHARS).trimEnd()

/** Those around a line, the nearest first, or all of them in order when there is none. */
function around(line: number | null, lines: ShownLine[]): ShownLine[] {
  if (line === null) return lines
  const distance = ({ number }: ShownLine) => Math.abs(number - line)
  return lines
    .filter((shown) => distance(shown) <= LINE_WINDOW)
    .sort((one, other) => distance(one) - distance(other))
}

/** The shown lines a quote is taken from; none when it is not there. */
function linesQuoted(
  { evidence, line }: Pick<LlmFinding, 'evidence' | 'line'>,
  lines: ShownLine[],
  isIn = overlaps,
): ShownLine[] {
  const [first, ...rest] = evidence
    .split('\n')
    .map(squash)
    .filter((text) => text.length > 2)
  if (!first) return []
  let partial: ShownLine[] | undefined
  for (const shown of around(line, lines)) {
    if (!isQuoteOf(shown.text, first, isIn)) continue
    // The rest of a multi-line quote must follow the first line, not appear anywhere in the file.
    const next = lines.filter(
      ({ number }) => number > shown.number && number <= shown.number + rest.length + 2,
    )
    const following = rest.flatMap(
      (text) => next.find((other) => isQuoteOf(other.text, text, isIn)) ?? [],
    )
    if (following.length !== rest.length) continue
    const isWhole = shown.text === first || redact(shown.text) === first
    const isPartOfNamed = shown.number === line && first.length < shown.text.length
    if (line === null || isWhole || isPartOfNamed) return [shown, ...following]
    partial ??= [shown, ...following]
  }
  return partial ?? []
}

/**
 * A quote of a part of the reported line is about that line. Near it a whole match comes before a
 * partial one, the nearest of either first. With no number, keep file order so a caller can look for
 * a second occurrence after this one.
 */
export function quotedAt(
  finding: Pick<LlmFinding, 'evidence' | 'line'>,
  lines: ShownLine[],
  isIn?: typeof overlaps,
): number | null {
  return linesQuoted(finding, lines, isIn)[0]?.number ?? null
}

/** What is left of a name without the characters a model does not see in it, or writes otherwise. */
const plainName = (file: string) => file.replace(/\\[nrt]|[\s"'\\]/g, '')

/**
 * The shown files a finding may be about, the one it names letter by letter first. Some models put
 * `./`, `/` or the diff's own `b/` in front.
 */
function filesMeant(file: string, shown: ReadonlyMap<string, ShownLine[]>): string[] {
  const called = (plain: string) => [...shown.keys()].filter((name) => plainName(name) === plain)
  const plain = plainName(file)
  const alike = called(plain)
  if (alike.length === 0) return called(plain.replace(/^(?:\.?|b)\//, ''))
  return alike.toSorted((one, other) => Number(other === file) - Number(one === file))
}

/** The claim in one line, by which it is listed and dismissed. Some models only say it in the body. */
const claimOf = ({ title, body }: LlmFinding) =>
  squash(title) || squash(body).slice(0, MAX_TITLE_CHARS)

/**
 * A finding stands on the lines it was shown: its file must be in this slice, and its evidence —
 * the line it quotes — must be there, near the line it reports; the finding moves onto that line and
 * quotes it whole, which is how a later round finds it again. Everything else is speculation about
 * unseen code.
 */
export function groundFindings(findings: LlmFinding[], diff: string): GroundedFindings {
  const shown = newSideLines(diff)
  const result: GroundedFindings = { kept: [], outsideSlice: 0, unquoted: 0, wordless: 0 }
  for (const finding of findings) {
    const meant = filesMeant(finding.file, shown)
    const places = meant.flatMap((file) => {
      const quoted = linesQuoted(finding, shown.get(file) ?? [])
      const evidence = quoted.map(({ text }) => asEvidence(text)).join('\n')
      return quoted[0] ? { file, line: quoted[0].number, evidence } : []
    })
    const title = claimOf(finding)
    if (meant.length === 0) result.outsideSlice += 1
    else if (!places[0]) result.unquoted += 1
    else if (!title) result.wordless += 1
    else result.kept.push({ ...finding, ...places[0], title })
  }
  return result
}

function stateOf(section: string): string {
  const { header } = readSection(section)
  if (isDeletion(header)) return 'deleted'
  if (isAddition(header)) return 'added'
  const signs = linesOf(section).map(({ sign }) => sign)
  const count = (wanted: string) => signs.filter((sign) => sign === wanted).length
  return `+${count('+')} −${count('-')}`
}

/** The whole PR's file list, so a slice knows what exists beyond what it can see. */
export function buildFileManifest(diff: string): string {
  const files = sectionsOf(diff).map((section) => `- ${pathOf(section)} (${stateOf(section)})`)
  if (files.length === 0) return ''
  const shown = files.slice(0, MAX_MANIFEST_FILES)
  const more = files.length - shown.length
  return `## Files changed in this PR (${files.length}) — you review one slice of it

${shown.join('\n')}${more > 0 ? `\n- …and ${more} more` : ''}

Every file listed exists at the head of this PR unless it says deleted, also where your slice does
not show it.`
}
