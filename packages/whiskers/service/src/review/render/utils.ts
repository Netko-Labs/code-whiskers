import type { LlmFinding, ReviewContract } from '@code-whiskers/whiskers-domain'
import { asCode, plural } from '../../shared/words'
import { incompleteOf, unreadList, unreadNextStep, withoutCoverage } from '../coverage'
import type { ReviewCommit } from '../types'
import {
  BLOCKING_SEVERITIES,
  BOT_NAME,
  DISMISSED_MARKER,
  LOOP_HEADLINE,
  MAX_FAILURE_CHARS,
  MAX_HIGHLIGHTS,
  MAX_TABLE_ROWS,
  MAX_TEXT_CHARS,
  REACTION_HINT,
  REPLY_HINT,
  RESTORED_MARKER,
  SEVERITY_LABEL,
  SEVERITY_ORDER,
} from './constants'
import { inert } from './inert'
import { cutNote, incompleteNote, skippedNotes, uncheckedNote } from './left-out'
import { collapsed, quote, runAgainHint } from './text'
import type { ReportFinding, ReviewCoverage, ReviewReport } from './types'

function bySeverity(a: LlmFinding, b: LlmFinding): number {
  return SEVERITY_ORDER.indexOf(a.severity) - SEVERITY_ORDER.indexOf(b.severity)
}

// A pipe or newline inside a cell ends the table row.
function tableCell(text: string): string {
  return text
    .replace(/(?<!\s)\s*\n\s*/g, ' ')
    .replace(/\|/g, '\\|')
    .trim()
}

// Two segments keep `review/index.ts` apart from `render/index.ts` without a full-path column.
function shortPath(file: string): string {
  return file.split('/').slice(-2).join('/')
}

/** `encodeURI` leaves `#` and `?` as they are, and either would end the path: `src/C#/app.cs`. */
function pathInUrl(path: string): string {
  return encodeURI(path).replace(/[#?]/g, encodeURIComponent)
}

/** A place in the code at one commit, as short as it can be told apart by. */
export function locationLink(
  finding: Pick<LlmFinding, 'file' | 'line'>,
  target: ReviewCommit,
): string {
  const anchor = finding.line === null ? '' : `#L${finding.line}`
  const label =
    finding.line === null ? shortPath(finding.file) : `${shortPath(finding.file)}:${finding.line}`
  const url = `https://github.com/${target.owner}/${target.repo}/blob/${target.headSha}/${pathInUrl(finding.file)}${anchor}`
  const title = finding.file.replaceAll('`', '').replace(/["\\]/g, '\\$&')
  return `[${asCode(label)}](${url} "${title}")`
}

/** One sentence per reviewed section; exact repeats collapse, list markers are ours to add. */
export function summaryLines(summary: string): string[] {
  const lines = summary
    .split('\n')
    .map((line) => line.replace(/^\s*[-*•]\s+/, '').trim())
    .filter(Boolean)
  return [...new Set(lines)]
}

const HEADLINE = {
  approve: 'Approved',
  request_changes: 'Changes requested',
  comment: 'Reviewed in part',
} as const

function verdictLine({ review, carried }: ReviewReport): string {
  const headline = HEADLINE[review.verdict]
  const { findings } = review
  if (findings.length === 0) {
    return `**${headline}** · ${carried?.open ? 'no new findings' : 'no findings'}`
  }

  const blocking = findings.filter((f) => BLOCKING_SEVERITIES.has(f.severity)).length
  const spread = `${plural(findings.length, 'finding')} across ${plural(new Set(findings.map((f) => f.file)).size, 'file')}`
  return blocking > 0
    ? `**${headline}** · ${blocking} blocking, ${spread}`
    : `**${headline}** · ${spread}, none blocking`
}

function coverageNote(coverage: ReviewCoverage): string {
  const incomplete = incompleteOf(coverage)
  if (!incomplete) return ''
  const { skipped, total, reason } = incomplete
  const names = unreadList(coverage, asCode)
  // Into how many sections a long file would have gone tells the reader nothing.
  const count =
    reason === 'too_long' ? '' : `${skipped} of ${plural(total, 'section')} could not be reviewed.`
  const note = [
    count,
    names && `Not read in full: ${names}.`,
    `Everything here covers the rest; ${unreadNextStep(incomplete)}.`,
  ]
  return `_${note.filter(Boolean).join(' ')}_`
}

function findingsTable(findings: LlmFinding[], target: ReviewCommit): string {
  const shown = findings.slice(0, MAX_TABLE_ROWS)
  const rows = shown.map(
    (f) =>
      `| ${SEVERITY_LABEL[f.severity]} | ${tableCell(locationLink(f, target))} | ${tableCell(f.title)} |`,
  )
  const hidden = findings.length - shown.length
  const table = ['| Severity | Where | Finding |', '| --- | --- | --- |', ...rows].join('\n')
  return hidden > 0
    ? `${table}\n\nPlus ${hidden} more, on the diff or in the ${BOT_NAME} console.`
    : table
}

function highlights(summary: string): string {
  const lines = summaryLines(withoutCoverage(summary))
  if (lines.length === 0) return ''
  const shown = lines.slice(0, MAX_HIGHLIGHTS).map((line) => `- ${line}`)
  const hidden = lines.length - shown.length
  if (hidden > 0) shown.push(`- Plus ${plural(hidden, 'more section')}.`)
  return `**What this changes**\n\n${shown.join('\n')}`
}

function fix(suggestion: string): string {
  const text = suggestion.trim()
  if (text.includes('\n') && !text.includes('```')) return `**Fix**\n\n\`\`\`\n${text}\n\`\`\``
  // A fence behind the lead would open where it should close, and take the rest of the comment.
  return `**Fix**${text.startsWith('```') ? '\n\n' : ' — '}${inert(text)}`
}

function doneWhen(finding: LlmFinding): string {
  const condition = finding.doneWhen?.trim()
  return condition && BLOCKING_SEVERITIES.has(finding.severity) ? `_Done when ${condition}_` : ''
}

/** An inline review comment: the line it sits on already says where. */
export function renderFinding(finding: LlmFinding): string {
  const head = `**${SEVERITY_LABEL[finding.severity]} · ${finding.category}** — ${finding.title}`
  return [
    head,
    finding.body.trim(),
    finding.suggestion ? fix(finding.suggestion) : '',
    doneWhen(finding),
  ]
    .filter(Boolean)
    .join('\n\n')
}

/** Invisible on GitHub; the next round reads the finding's id back from its thread. */
function renderFindingMarker(finding: ReportFinding): string {
  if (!finding.fingerprint || !finding.sinceRound) return ''
  return `\n<!-- whiskers-finding ${finding.fingerprint} round=${finding.sinceRound} -->`
}

/** The whole inline comment. What is parsed back out of it ends at the first hint. */
export function renderFindingComment(finding: ReportFinding): string {
  const isBlocking = BLOCKING_SEVERITIES.has(finding.severity)
  const hints = isBlocking ? `${REACTION_HINT}\n${REPLY_HINT}` : REACTION_HINT
  return `${renderFinding(finding)}\n\n${hints}${renderFindingMarker(finding)}`
}

/** Invisible on GitHub; whoever takes the review with this id over sees that its verdict is out. */
export const renderReviewMarker = (reviewId: string): string =>
  `\n\n<!-- whiskers-review ${reviewId} -->`

export function renderDismissedReply(): string {
  return `Dismissed in CodeWhiskers. Bring it back there to open it again.\n\n${DISMISSED_MARKER}`
}

export function renderRestoredReply(): string {
  return `Open again: somebody brought it back in CodeWhiskers.\n\n${RESTORED_MARKER}`
}

export function renderLoopLine(contract: ReviewContract): string {
  const fixed = contract.fixed_since_last_round.length
  const withdrawn = contract.withdrawn_since_last_round?.length ?? 0
  return [
    `**${LOOP_HEADLINE[contract.verdict]}** (\`${contract.verdict}\`)`,
    `round ${contract.round}`,
    `${plural(contract.blockers.length, 'open blocker')}`,
    incompleteNote(contract.incomplete),
    fixed > 0 ? `${fixed} fixed since last round` : '',
    withdrawn > 0 ? `${withdrawn} withdrawn since last round` : '',
  ]
    .filter(Boolean)
    .join(' · ')
}

/**
 * GitHub refuses a text that is too long, and the review or the check with it: this one shows only
 * as many of its items as fit.
 */
function fitted(count: number, withFirst: (shown: number) => string): string {
  let shown = count
  let text = withFirst(shown)
  while (text.length > MAX_TEXT_CHARS && shown > 0) {
    shown = Math.min(shown - 1, Math.floor((shown * MAX_TEXT_CHARS) / text.length))
    text = withFirst(shown)
  }
  return text
}

/**
 * The contract a coding agent parses. When it is too long the suggestions go first, and after them
 * the blockers that weigh least.
 */
export function renderContractText(contract: ReviewContract): string {
  const { blockers, suggestions } = contract
  const withOnly = (kept: number, rest: ReviewContract['suggestions']) => {
    const shown = { ...contract, blockers: blockers.slice(0, kept), suggestions: rest }
    const note = cutNote(blockers.length - kept, suggestions.length - rest.length)
    return `Loop verdict for coding agents:\n\n\`\`\`json\n${JSON.stringify(shown, null, 2)}\n\`\`\`${note}`
  }
  const whole = withOnly(blockers.length, suggestions)
  if (whole.length <= MAX_TEXT_CHARS) return whole
  return fitted(blockers.length, (kept) => withOnly(kept, []))
}

function outsideDiff(findings: LlmFinding[], shown: number, target: ReviewCommit): string {
  if (findings.length === 0) return ''
  const blocks = [...findings]
    .sort(bySeverity)
    .slice(0, shown)
    .map((f) => `${locationLink(f, target)}\n\n${renderFinding(f)}`)
  const hidden = findings.length - blocks.length
  if (hidden > 0) blocks.push(`Plus ${hidden} more in the ${BOT_NAME} console.`)
  return collapsed(
    `${plural(findings.length, 'finding')} not on the diff`,
    blocks.join('\n\n---\n\n'),
  )
}

/** Earlier findings are not posted again; one line says they still count. */
function carriedNote(report: ReviewReport): string {
  const { open = 0, settled = 0 } = report.carried ?? {}
  const parts = [
    open > 0 ? `${plural(open, 'earlier finding')} still open on this PR` : '',
    settled > 0 ? `${settled} answered by you and not raised again` : '',
  ].filter(Boolean)
  return parts.length > 0 ? `<sub>${parts.join(' · ')}</sub>` : ''
}

/**
 * Verdict, then where the problems are, then what the PR does. Low-severity notes and findings
 * GitHub cannot anchor inline stay collapsed so the blocking rows are the first thing read.
 */
export function renderReviewBody(
  report: ReviewReport,
  target: ReviewCommit,
  unanchored: LlmFinding[] = [],
): string {
  const findings = [...report.review.findings].sort(bySeverity)
  const notable = findings.filter((f) => f.severity !== 'low')
  const notes = findings.filter((f) => f.severity === 'low')

  const parts = [
    verdictLine(report),
    coverageNote(report.coverage),
    uncheckedNote(report.unchecked),
    ...(report.remarks ?? []).map((remark) => `_${remark}_`),
    ...skippedNotes(report.skippedNotes),
    carriedNote(report),
    notable.length > 0 ? findingsTable(notable, target) : '',
    notes.length > 0
      ? collapsed(plural(notes.length, 'low-severity note'), findingsTable(notes, target))
      : '',
    highlights(report.review.summary),
  ]
  const footer = `<sub>${BOT_NAME} · ${report.model ?? 'no model'}</sub>`
  return fitted(unanchored.length, (shown) =>
    [...parts, outsideDiff(unanchored, shown, target), footer].filter(Boolean).join('\n\n'),
  )
}

/** Check-run annotations are plain text. */
export function renderAnnotation(finding: LlmFinding): string {
  const head = `${SEVERITY_LABEL[finding.severity]} · ${finding.category} — ${finding.title}`
  return [head, finding.body.trim()].filter(Boolean).join('\n\n')
}

export function renderFailureComment(headSha: string, message: string): string {
  return [
    `**Review failed** on \`${headSha.slice(0, 7)}\``,
    quote(message.slice(0, MAX_FAILURE_CHARS)),
    runAgainHint(),
  ].join('\n\n')
}
