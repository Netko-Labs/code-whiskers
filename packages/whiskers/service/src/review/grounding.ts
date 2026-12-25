import type { LlmFinding } from '@code-whiskers/whiskers-domain'
import parseDiff from 'parse-diff'
import { redact } from './providers/agent'
import type { GroundedFindings, ShownLine } from './types'

const MAX_MANIFEST_FILES = 150
// A quote may run past a shown line, but only a substantial one — `}` is inside everything.
const MIN_CONTAINED_CHARS = 12
const LINE_WINDOW = 6
// More than anybody writes in a line of code; a data file can be one line.
const MAX_QUOTED_CHARS = 500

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
  for (const file of parseDiff(diff)) {
    if (!file.to || file.to === '/dev/null') continue
    const lines = files.get(file.to) ?? []
    for (const change of file.chunks.flatMap((chunk) => chunk.changes)) {
      if (change.type === 'del') continue
      const number = change.type === 'add' ? change.ln : change.ln2
      const text = squash(change.content.slice(1))
      if (text) lines.push({ number, text })
    }
    files.set(file.to, lines)
  }
  return files
}

function overlaps(shown: string, quoted: string): boolean {
  return shown.includes(quoted) || (shown.length >= MIN_CONTAINED_CHARS && quoted.includes(shown))
}

/** An agentic reviewer's quote arrives with its tokens masked. */
const isQuoteOf = (shown: string, quoted: string) =>
  overlaps(shown, quoted) || overlaps(redact(shown), quoted)

const asEvidence = (line: string) => redact(line).slice(0, MAX_QUOTED_CHARS).trimEnd()

/** The shown lines a quote is taken from; none when it is not there. */
function linesQuoted(
  { evidence, line }: Pick<LlmFinding, 'evidence' | 'line'>,
  lines: ShownLine[],
): ShownLine[] {
  const [first, ...rest] = evidence
    .split('\n')
    .map(squash)
    .filter((text) => text.length > 2)
  if (!first) return []
  for (const shown of lines) {
    const isNear = line === null || Math.abs(shown.number - line) <= LINE_WINDOW
    if (!isNear || !isQuoteOf(shown.text, first)) continue
    // The rest of a multi-line quote must follow the first line, not appear anywhere in the file.
    const next = lines.filter(
      ({ number }) => number > shown.number && number <= shown.number + rest.length + 2,
    )
    const following = rest.flatMap(
      (text) => next.find((other) => isQuoteOf(other.text, text)) ?? [],
    )
    if (following.length === rest.length) return [shown, ...following]
  }
  return []
}

/**
 * Where the evidence's first line sits — near the reported line when there is one, since models
 * misnumber by a few lines but a quote from elsewhere in the file supports a different claim.
 */
export function quotedAt(
  finding: Pick<LlmFinding, 'evidence' | 'line'>,
  lines: ShownLine[],
): number | null {
  return linesQuoted(finding, lines)[0]?.number ?? null
}

/**
 * A finding stands on the lines it was shown: its file must be in this slice, and its evidence —
 * the line it quotes — must be there, near the line it reports; the finding moves onto that line and
 * quotes it whole, which is how a later round finds it again. Everything else is speculation about
 * unseen code.
 */
export function groundFindings(findings: LlmFinding[], diff: string): GroundedFindings {
  const shown = newSideLines(diff)
  const result: GroundedFindings = { kept: [], outsideSlice: 0, unquoted: 0 }
  for (const finding of findings) {
    const lines = shown.get(finding.file)
    const quoted = linesQuoted(finding, lines ?? [])
    const evidence = quoted.map(({ text }) => asEvidence(text)).join('\n')
    if (!lines) result.outsideSlice += 1
    else if (!quoted[0]) result.unquoted += 1
    else result.kept.push({ ...finding, line: quoted[0].number, evidence })
  }
  return result
}

/** The whole PR's file list, so a slice knows what exists beyond what it can see. */
export function buildFileManifest(diff: string): string {
  const files = parseDiff(diff)
    .map((file) => {
      const isDeleted = file.to === '/dev/null'
      const path = (isDeleted ? file.from : file.to) ?? ''
      const state = isDeleted
        ? 'deleted'
        : file.from === '/dev/null'
          ? 'added'
          : `+${file.additions} −${file.deletions}`
      return path ? `- ${path} (${state})` : ''
    })
    .filter(Boolean)
  if (files.length === 0) return ''
  const shown = files.slice(0, MAX_MANIFEST_FILES)
  const more = files.length - shown.length
  return `## Files changed in this PR (${files.length}) — you review one slice of it

${shown.join('\n')}${more > 0 ? `\n- …and ${more} more` : ''}

Every file listed exists at the head of this PR unless it says deleted, also where your slice does
not show it.`
}
