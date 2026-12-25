import { countOf, nounFor } from '@/components/shared/stats'
import { MINUTE_MS } from '@/shared/format-date'
import { shortSha } from '@/shared/github-url'
import { upperFirst } from '@/shared/letter-case'
import { workerSentence } from '../../../../shared/worker-words'
import type { LoopFacts, LoopSentenceInput, UnreadFile } from '../types'
import { INTERRUPTED_PATTERN, NUMBER_WORDS, ROUND_LIMIT } from '../values'
import { isInterrupted, isLeftToPerson, isPartialReview, isReadNextTime } from './format'
import { handoverReason, isOfOtherBase } from './standing'

const PERSON_DECIDES = 'A person decides from here.'
const VERDICT_COMES = 'Nothing left to fix; Whiskers updates its verdict on its own.'
const PAUSED = 'reviews are paused, so nobody reads the next push'

/** A sentence starts with a word: "two findings", "14 findings". */
export function inWords(count: number, noun: string): string {
  return `${NUMBER_WORDS[count] ?? count} ${nounFor(count, noun)}`
}

const commitOf = (sha: string | null | undefined) =>
  sha ? `\`${shortSha(sha)}\`` : 'the newest push'

const reasonIn = (text: string | null | undefined): string =>
  text?.trim() ? ` ${workerSentence(text)}` : ''

function roundIn({ round }: LoopFacts): string {
  if (round === null) return ''
  return round > ROUND_LIMIT ? `Round ${round}. ` : `Round ${round} of ${ROUND_LIMIT}. `
}

function leftInWords({ toFix, critical }: LoopFacts): string {
  if (critical === toFix) return `${inWords(toFix, 'critical finding')} left`
  const among = critical > 0 ? `, ${NUMBER_WORDS[critical] ?? critical} of them critical` : ''
  return `${inWords(toFix, 'finding')} left${among}`
}

function unreadInWords(files: UnreadFile[]): string {
  if (files.length === 0) return 'part of the change'
  return inWords(files.length, 'file')
}

/** What reads the rest: a file that is too long is left out of the next review as well. */
function whoReadsRest(unread: UnreadFile[], isPaused: boolean): string {
  const them = unread.length > 1 ? 'them' : 'it'
  if (isLeftToPerson(unread)) return `a person reads ${them} before this merges`
  if (isPaused) return PAUSED
  const again = unread.filter(isReadNextTime).length
  const which = again < unread.length ? `${NUMBER_WORDS[again] ?? again} of them` : them
  return `the next review tries ${which} again`
}

/** Files hold the merge as well, however many findings are fixed. */
const alsoUnread = ({ unread }: LoopFacts): string =>
  unread.length > 0 ? `, and ${inWords(unread.length, 'file')} not read` : ''

const isReadInFull = ({ unread, settled }: LoopFacts): boolean =>
  unread.length === 0 && !isPartialReview(settled?.summary ?? null)

function workLeft(facts: LoopFacts, isPaused: boolean): string {
  const { toFix, unread } = facts
  if (toFix > 0) {
    const next = isPaused ? PAUSED : 'Whiskers reads the next push on its own'
    return `${roundIn(facts)}${upperFirst(leftInWords(facts))}${alsoUnread(facts)}; ${next}.`
  }
  if (isReadInFull(facts)) return `${roundIn(facts)}${VERDICT_COMES}`
  const what = `${unreadInWords(unread)} ${unread.length > 1 ? 'were' : 'was'} not read`
  return `${roundIn(facts)}Nothing left to fix, but ${what}; ${whoReadsRest(unread, isPaused)}.`
}

function handover(facts: LoopFacts): string {
  const { toFix, unread, round } = facts
  const reason = handoverReason(facts)
  if (reason === 'round_limit') {
    const after = inWords(round ?? ROUND_LIMIT, 'round')
    return `Whiskers stopped after ${after} with ${inWords(toFix, 'finding')} left${alsoUnread(facts)}. ${PERSON_DECIDES}`
  }
  if (reason === 'stalled') {
    const same = toFix === 1 ? 'the same finding' : `the same ${inWords(toFix, 'finding')}`
    return `Whiskers stopped: two pushes in a row left ${same} open${alsoUnread(facts)}. ${PERSON_DECIDES}`
  }
  if (isReadInFull(facts)) return VERDICT_COMES
  const them = unread.length > 1 ? 'them' : 'it'
  return `Nothing left to fix, but Whiskers could not read ${unreadInWords(unread)}. A person reads ${them} and decides from here.`
}

function merged({ toFix, settled, head, round }: LoopFacts): string {
  if (!settled) return 'Merged before Whiskers read it.'
  if (toFix > 0) return `Merged with ${inWords(toFix, 'finding')} left to fix.`
  const after = round === null ? '' : ` after ${inWords(round, 'round')}`
  return head !== null && settled.headSha !== head
    ? `Merged${after}. Nobody read its last push, ${commitOf(head)}.`
    : `Merged${after} with nothing left to fix.`
}

function closed({ toFix }: LoopFacts): string {
  if (toFix === 0) return 'Closed without merging.'
  return `Closed without merging. ${upperFirst(inWords(toFix, 'finding'))} ${toFix > 1 ? 'were' : 'was'} never fixed.`
}

function reading({ review }: LoopFacts, now: Date): string {
  const what = `Reading ${commitOf(review?.headSha)}`
  if (!review?.startedAt) return `${what}.`
  const minutes = Math.floor((now.getTime() - review.startedAt.getTime()) / MINUTE_MS)
  if (minutes < 1) return `${what}, just started.`
  return `${what}, ${minutes < 60 ? inWords(minutes, 'minute') : 'over an hour'} in.`
}

function failed({ review }: LoopFacts, isPaused: boolean): string {
  const how = review && isInterrupted(review) ? 'was interrupted' : 'failed'
  const why = reasonIn(review?.summary?.replace(INTERRUPTED_PATTERN, ''))
  const next = isPaused ? 'Reviews are paused for this repository.' : 'Run it again, or push.'
  return `The review of ${commitOf(review?.headSha)} ${how}.${why} ${next}`
}

/** The branch its newest commit was read against, when that is not the one it goes into now. */
function baseBefore({ review, head, base }: LoopFacts): string | null {
  if (review?.status !== 'completed' || (head && review.headSha !== head)) return null
  return isOfOtherBase(review, base) ? (review.baseRef ?? null) : null
}

function whatIsUnread(facts: LoopFacts): string {
  const { head, base } = facts
  const before = baseBefore(facts)
  if (before) {
    return `The base branch is \`${base}\` now, and ${commitOf(head)} was read against \`${before}\``
  }
  return head ? `Nobody has read ${commitOf(head)}, the newest push` : 'Nobody has read it'
}

function unread(facts: LoopFacts, isPaused: boolean): string {
  const { review, head } = facts
  const isDropped = review?.status === 'superseded' && (!head || review.headSha === head)
  if (isDropped && review.summary) {
    return `${upperFirst(commitOf(review.headSha))} was not reviewed.${reasonIn(review.summary)}`
  }
  const what = whatIsUnread(facts)
  return isPaused
    ? `${what}: reviews are paused for this repository.`
    : `${what}. Run a review, or push again.`
}

/** Where the loop stands and who moves next. Commits are in backticks, for `CodeText`. */
export function loopSentence({
  facts,
  isPaused = false,
  now = new Date(),
}: LoopSentenceInput): string {
  switch (facts.standing) {
    case 'merged':
      return merged(facts)
    case 'closed':
      return closed(facts)
    case 'queued':
      return `${upperFirst(commitOf(facts.review?.headSha))} is waiting for its turn; Whiskers starts on its own.`
    case 'reading':
      return reading(facts, now)
    case 'failed':
      return failed(facts, isPaused)
    case 'unread':
      return unread(facts, isPaused)
    case 'needs_human':
      return handover(facts)
    case 'mergeable': {
      if (facts.isDraft) return 'Nothing left to fix. It is still a draft.'
      if (facts.suggestions === 0) return 'Ready to merge.'
      const verb = facts.suggestions > 1 ? 'are' : 'is'
      return `Ready to merge. ${upperFirst(inWords(facts.suggestions, 'suggestion'))} ${verb} still open.`
    }
    default:
      return workLeft(facts, isPaused)
  }
}

/** Once nothing is left to fix, `loopSentence` says who reads the files; before, it only counts them. */
export const isReaderNamed = ({ standing, toFix }: LoopFacts): boolean =>
  toFix === 0 && ['needs_human', 'needs_changes', 'blocked'].includes(standing)

/** With every finding settled: what still holds it. */
function restInRow(facts: LoopFacts): string {
  const { unread } = facts
  if (isReadInFull(facts)) return 'Verdict on its way'
  if (unread.length === 0) return 'Not read in full'
  return unread.some(isReadNextTime)
    ? `${countOf(unread.length, 'file')} not read`
    : `${countOf(unread.length, 'file')} nobody read`
}

function toFixInRow({ toFix, critical }: LoopFacts): string {
  if (critical === 0) return `${toFix} to fix`
  return critical === toFix
    ? `${critical} critical to fix`
    : `${toFix} to fix, ${critical} critical`
}

function handoverInRow(facts: LoopFacts): string {
  const reason = handoverReason(facts)
  if (reason === 'unread') return restInRow(facts)
  return reason === 'round_limit'
    ? `${facts.toFix} left after ${countOf(facts.round ?? ROUND_LIMIT, 'round')}`
    : `${facts.toFix} left, no progress`
}

/** The same for one row of a list, without what its band has said: that it is ready, or unread. */
export function loopWords(facts: LoopFacts, pushes: number): string {
  const { standing, toFix, suggestions, isDraft, round } = facts
  switch (standing) {
    case 'merged':
      return toFix > 0 ? `Merged with ${toFix} to fix` : ''
    case 'closed':
      return toFix > 0 ? `${toFix} never fixed` : ''
    case 'queued':
      return `Push ${pushes} waits its turn`
    case 'reading':
      return `Reading push ${pushes}`
    case 'failed':
      return 'Review failed'
    case 'unread': {
      const before = baseBefore(facts)
      if (before) return `Read against ${before}`
      return round === null ? '' : `Read up to round ${round}`
    }
    case 'needs_human':
      return handoverInRow(facts)
    case 'mergeable':
      if (isDraft) return 'Nothing left to fix'
      return suggestions > 0 ? countOf(suggestions, 'suggestion') : ''
    default:
      return toFix > 0 ? toFixInRow(facts) : restInRow(facts)
  }
}
