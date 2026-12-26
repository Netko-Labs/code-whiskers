import type { Finding, LoopVerdict, Review } from '@code-whiskers/whiskers-domain'
import { asCode } from '../../shared/words'
import { DISMISSED_IN_CONSOLE } from '../constants'
import { coverageOf, incompleteOf, unreadNextStep } from '../coverage'
import { byWeight, MAX_ROUNDS, restsOn, verdictOf } from '../loop'
import { BLOCKING_SEVERITIES, inert, LOOP_HEADLINE } from '../render'
import type { HumanReason } from '../types'
import {
  BRIEF_MARKER,
  HOTSPOT_LIMIT,
  HUMAN_REASON,
  IGNORED_BY,
  LEFT_NO_TITLE,
  LET_GO,
  LIST_LIMIT,
  MEMORY_LIMIT,
} from './constants'
import type { BriefInput, BriefItem, BriefNote, BriefRound, MergeBrief } from './types'

const where = (item: Pick<BriefItem, 'file' | 'line'>) =>
  asCode(`${item.file}${item.line ? `:${item.line}` : ''}`)

/** Two pushes later what the last check missed says more than what was asked for at first. */
function whatIsLeft({ doneWhen, recheck, recheckReason }: BriefItem): string {
  if (recheck === 'open' && recheckReason) return ` — still missing: ${recheckReason}`
  const done = doneWhen ? ` — done when ${doneWhen}` : ''
  return recheck === 'unchecked' && recheckReason
    ? `${done} (not checked again: ${recheckReason})`
    : done
}

function letGo({ answer, dismissal }: BriefItem): string {
  const person = dismissal && IGNORED_BY.exec(dismissal)?.[1]
  if (person) return ` (ignored by ${person})`
  if (dismissal) return ` (${DISMISSED_IN_CONSOLE})`
  const how = answer && LET_GO[answer.how]
  return how ? ` (${how}${answer.by ? ` by @${answer.by}` : ''})` : ''
}

function itemLine(item: BriefItem): string {
  const title = item.threadUrl ? `[${item.title}](${item.threadUrl})` : item.title
  return `- **${item.severity}** ${title} ${where(item)}${letGo(item)}${whatIsLeft(item)}`
}

const bodiesOf = (notes: BriefNote[], kind: string) =>
  notes.filter((note) => note.kind === kind).map((note) => `- ${note.body}`)

function list(title: string, lines: string[]): string {
  if (lines.length === 0) return ''
  const shown = lines.slice(0, LIST_LIMIT).map(inert)
  const more = lines.length > shown.length ? `\n- …and ${lines.length - shown.length} more` : ''
  return `\n\n### ${title}\n${shown.join('\n')}${more}`
}

/** Files the reviewer kept coming back to, counted once per finding id across every round. */
function hotspotsOf(findings: Finding[]) {
  const seen = new Map<string, Set<string>>()
  for (const finding of findings) {
    const ids = seen.get(finding.file) ?? new Set<string>()
    ids.add(finding.fingerprint ?? finding.title)
    seen.set(finding.file, ids)
  }
  return [...seen.entries()]
    .map(([file, ids]) => ({ file, findings: ids.size }))
    .filter((spot) => spot.findings > 1)
    .sort((a, b) => b.findings - a.findings)
    .slice(0, HOTSPOT_LIMIT)
}

/**
 * A docs-only pass repeats the round before it and is none of its own; a push that brought nothing
 * of the author's shares its number. Either is where that round stands now, so what is open again by
 * then was not settled in it.
 */
function roundsOf(reviews: Review[], findings: Finding[]): BriefRound[] {
  const raised = [...reviews.flatMap(({ answered }) => answered), ...findings]
  const titleOf = new Map(
    raised.flatMap((f) => (f.fingerprint ? [[f.fingerprint, f.title] as const] : [])),
  )
  const rounds = new Map<number, BriefRound>()
  for (const review of reviews) {
    const round = review.round ?? rounds.size + (review.diffScope === 'docs' ? 0 : 1)
    const known = rounds.get(round)
    const isOpen = (id: string) =>
      findings.some((f) => f.reviewId === review.id && f.fingerprint === id)
    rounds.set(round, {
      round,
      head: review.headSha,
      verdict: review.loopVerdict,
      fixed: [...(known?.fixed ?? []), ...(review.fixedSinceLastRound ?? [])].filter(
        (id) => !isOpen(id),
      ),
      withdrawn: [...(known?.withdrawn ?? []), ...(review.withdrawnSinceLastRound ?? [])].filter(
        (id) => !isOpen(id),
      ),
    })
  }
  return [...rounds.values()].map((round) => ({
    ...round,
    fixed: round.fixed.map((id) => titleOf.get(id) ?? id),
    withdrawn: round.withdrawn.map((id) => titleOf.get(id) ?? LEFT_NO_TITLE),
  }))
}

/** Blockers no round has any more, and none names as fixed or withdrawn: a person settled them. */
function waivedOf(reviews: Review[], findings: Finding[]): Finding[] {
  const left = new Map<string, Finding>()
  for (const review of reviews) {
    const { id, answered, fixedSinceLastRound = [], withdrawnSinceLastRound = [] } = review
    for (const finding of answered) left.set(finding.fingerprint, finding)
    for (const settled of [...fixedSinceLastRound, ...withdrawnSinceLastRound]) left.delete(settled)
    for (const row of findings) {
      if (row.reviewId === id && row.fingerprint) left.set(row.fingerprint, row)
    }
  }
  return [...left.values()].filter(({ severity }) => BLOCKING_SEVERITIES.has(severity))
}

/** Not stored, so it is told from what is: see `limitLoop` for the ways the loop hands over. */
function humanReasonOf(verdict: LoopVerdict, round: number, open: number): HumanReason | null {
  if (verdict !== 'needs_human') return null
  if (open === 0) return 'unread'
  return round >= MAX_ROUNDS ? 'round_limit' : 'stalled'
}

/** Why the verdict on a commit, in that word, no longer counts. */
function doubtAbout(headSha: string, word: string, unread?: BriefInput['unreadHead']): string {
  if (!unread || unread.sha === headSha) {
    return `This commit was to be reviewed again and has no new verdict, so this one (${word}) no longer counts.`
  }
  const sha = unread.sha.slice(0, 7)
  if (unread.reason === 'failed') {
    return `Review failed on \`${sha}\`. Press **Re-run** on the check to have that push read.`
  }
  return `This verdict (${word}) is of an earlier commit: nobody read \`${sha}\`, because reviews were paused.`
}

/** Why a person has it, and for what nobody read, what gets it read. */
function handedOver(latest: Review, reason: HumanReason): string {
  const incomplete = reason === 'unread' ? incompleteOf(coverageOf(latest)) : null
  const next = incomplete ? `: ${unreadNextStep(incomplete)}` : ''
  return `\n\nHanded over because ${HUMAN_REASON[reason]}${next}.`
}

/** Said without a count: the comment stays while the layers below are merged one after the other. */
function stackLine(place: BriefInput['place']): string {
  if (!place || place.layer === 1) return ''
  const { stack, layer } = place
  const where = layer ? `layer ${layer} of stack #${stack}` : `in stack #${stack}`
  return `\n\nThis is ${where}: merging it also merges every open layer below it.`
}

/**
 * The one card a person reads before merging: where the loop ended and why, what it fixed on the
 * way, what is still open, and which team notes shaped it. Built from stored rounds, no model.
 */
export function buildMergeBrief(input: BriefInput): MergeBrief | null {
  const latest = input.reviews.at(-1)
  if (!latest?.loopVerdict) return null
  const rounds = roundsOf(input.reviews, input.findings)
  const current = input.findings.filter((f) => f.reviewId === latest.id).toSorted(byWeight)
  const open = current.filter((f) => BLOCKING_SEVERITIES.has(f.severity))
  const suggestions = current.filter((f) => !BLOCKING_SEVERITIES.has(f.severity))
  const waived = waivedOf(input.reviews, [...input.findings, ...(input.dismissed ?? [])])
    .filter((f) => !current.includes(f))
    .toSorted(byWeight)
    .map((f) => ({ ...f, dismissal: input.dismissalOf?.(f) }))
  const hotspots = hotspotsOf(input.findings)
  const memory = (latest.memoryApplied ?? []).slice(0, MEMORY_LIMIT)
  const memorySkipped = latest.memorySkipped ?? []
  const unread = latest.unreadFiles ?? []
  const remarks = latest.remarks ?? []
  const round = latest.round ?? rounds.length
  const fixedCount = rounds.reduce((total, r) => total + r.fixed.length, 0)

  const verdict = verdictOf(latest, current)
  const humanReason = humanReasonOf(verdict, round, open.length)
  const reason = humanReason ? handedOver(latest, humanReason) : ''
  const basis = restsOn(input.reviews, latest)
  const isReplaced = input.isReplaced ?? false
  const word = LOOP_HEADLINE[verdict].toLowerCase()
  const doubt = isReplaced ? `\n\n${doubtAbout(latest.headSha, word, input.unreadHead)}` : ''
  const markdown = [
    `## Merge brief — ${isReplaced ? 'Out of date' : LOOP_HEADLINE[verdict]}${doubt}`,
    `\n\n\`${latest.headSha.slice(0, 7)}\` · round ${round} · ${fixedCount} fixed along the way · ${open.length} blocker${open.length === 1 ? '' : 's'} open${reason}${stackLine(input.place)}`,
    basis ? `\n\n${basis}` : '',
    list(
      'What the loop fixed',
      rounds.flatMap((r) => r.fixed.map((title) => `- round ${r.round}: ${title}`)),
    ),
    list(
      'What the loop withdrew (a second look found no problem)',
      rounds.flatMap((r) => r.withdrawn.map((title) => `- round ${r.round}: ${title}`)),
    ),
    list('Still blocking', open.map(itemLine)),
    list(
      'Not checked for a fix (a person answered, resolved or dismissed it)',
      waived.map(itemLine),
    ),
    list(
      'Not read in full',
      unread.map((file) => `- ${asCode(file)}`),
    ),
    list(
      'What the reviewer went without',
      remarks.map((remark) => `- ${remark}`),
    ),
    list('Suggestions left (non-blocking)', suggestions.map(itemLine)),
    list(
      'Where to look',
      hotspots.map((spot) => `- ${asCode(spot.file)} — ${spot.findings} findings across rounds`),
    ),
    list(
      'Team memory applied',
      memory.map((note) => `- (${note.kind}) ${note.body}`),
    ),
    list('Team rules not checked (they did not fit)', bodiesOf(memorySkipped, 'rule')),
    list('“Do not flag” notes not read (they did not fit)', bodiesOf(memorySkipped, 'dont_flag')),
    `\n\n${BRIEF_MARKER}`,
  ].join('')

  return {
    pr: input.pr,
    head: latest.headSha,
    round,
    verdict,
    isReplaced,
    humanReason,
    rounds,
    open,
    waived,
    suggestions,
    unread,
    remarks,
    hotspots,
    memory,
    memorySkipped,
    markdown,
  }
}
