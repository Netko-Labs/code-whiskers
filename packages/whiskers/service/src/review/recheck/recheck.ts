import { createLogger } from '@code-whiskers/logger'
import type { LlmRecheck } from '@code-whiskers/whiskers-domain'
import { isReviewable } from '../chunk'
import { fetchDeltaDiff, isWrittenIn } from '../delta'
import { failureReasonOf } from '../failures'
import { isSameTree } from '../github'
import { rowsOf, SEVERITY_RANK } from '../loop'
import { backoffMs, isTransient, isWorthAsking } from '../retry'
import { isRowOf } from '../settle'
import type { PriorThread } from '../types'
import { MAX_CHECKED } from './constants'
import { groundRuling } from './ground'
import { recheckPrompt } from './prompt'
import { gatherQuestion } from './question'
import { createSourceReader } from './source'
import type { Asking, CheckedBlocker, OpenBlocker, RecheckInput, Ruling } from './types'
import { isLetGo, isWaitedFor } from './utils'
import { FOR_A_PERSON, NOT_LISTED, NOT_REVIEWED, OPENED_AGAIN, OVER_LIMIT } from './values'

const logger = createLogger('whiskers-review')

/**
 * What an agent waits to hear about first, then what nobody could tell the last time, then the worst
 * and what has been open longest.
 */
function byUrgency(a: OpenBlocker, b: OpenBlocker): number {
  const isLeftover = ({ row }: OpenBlocker) => row?.recheck === 'unchecked'
  const rank = ({ thread }: OpenBlocker) => SEVERITY_RANK[thread.severity ?? 'high']
  const since = ({ thread, row }: OpenBlocker) => thread.round ?? row?.sinceRound ?? 1
  return (
    Number(isWaitedFor(b.thread)) - Number(isWaitedFor(a.thread)) ||
    Number(isLeftover(b)) - Number(isLeftover(a)) ||
    rank(b) - rank(a) ||
    since(a) - since(b)
  )
}

/** Whether the review before this one saw the files as they are now, in this commit or another one. */
async function sawSameCode({ ref, headSha, delta, blockers }: RecheckInput): Promise<boolean> {
  if (!delta || blockers.length === 0) return false
  if (delta.from === headSha) return true
  // Only a rebase leaves open what lies between the two.
  return delta.raw === null && (await isSameTree(ref, delta.from, headSha).catch(() => false))
}

/**
 * What the review before this one made of it: of the same code a second look could only differ by
 * chance. Null for what nobody could tell then, or somebody has written about.
 */
function saidBefore({ thread, row }: OpenBlocker): Ruling | null {
  if (!row || row.recheck === 'unchecked') return null
  if (isWaitedFor(thread) || thread.remarks?.length) return null
  return row.recheck && row.recheckReason
    ? { outcome: row.recheck, reason: row.recheckReason }
    : { outcome: 'raised' }
}

/** What needs no model: null for a blocker that has to be looked at. */
function knownRuling(
  blocker: OpenBlocker,
  input: RecheckInput,
  isSameCode: boolean,
): Ruling | null {
  const { isUnchanged, isUnlisted } = input
  const { thread, row, gone } = blocker
  if (isUnlisted) return { outcome: 'unchecked', reason: NOT_LISTED }
  if (gone) return { outcome: 'fixed', reason: gone, proof: null }
  if (!isReviewable(thread.path, input.unreviewedPaths)) {
    return { outcome: 'unchecked', reason: NOT_REVIEWED }
  }
  // Until somebody has looked again, the code they saw is the code there is.
  const isSeen = isUnchanged && (!row?.recheck || row.recheckReason === OPENED_AGAIN)
  if (thread.isReopened && isSeen) return { outcome: 'open', reason: OPENED_AGAIN }
  return isSameCode ? saidBefore(blocker) : null
}

async function ask(question: string, { session, tokens }: Asking): Promise<LlmRecheck> {
  const opened = await session()
  for (let attempt = 1; ; attempt += 1) {
    try {
      return await opened.recheck(question, tokens)
    } catch (error) {
      if (attempt >= opened.retry.maxAttempts || !isWorthAsking(error)) throw error
      await Bun.sleep(backoffMs(attempt))
    }
  }
}

const unanswered = (error: unknown): Ruling => ({
  outcome: 'unchecked',
  reason: failureReasonOf(error),
})

/** One question about all of `due`, and each answer held against the code. */
async function rulingsOn(
  due: OpenBlocker[],
  input: RecheckInput,
  asking: Asking,
): Promise<Ruling[]> {
  const { ref, headSha } = input
  const read = createSourceReader(input)
  try {
    const question = await gatherQuestion(due, input, read)
    const { rulings } = await ask(recheckPrompt(question), asking)
    return await Promise.all(
      due.map((_, at) =>
        groundRuling(
          rulings.filter(({ blocker }) => blocker === at + 1),
          headSha,
          read,
        ).catch(unanswered),
      ),
    )
  } catch (error) {
    logger.warn({ ...ref, blockers: due.length, err: error }, 'earlier blockers not checked again')
    return due.map(() => unanswered(error))
  }
}

/**
 * What was pushed since a review could last tell about it; nothing after a force-push, when nobody
 * knows. Throws while GitHub does not answer: that is no reason to call its fix seen.
 */
async function pushedSince(thread: PriorThread, input: RecheckInput): Promise<string> {
  const { ref, headSha, delta, history } = input
  const last = history.reviews.findLast(
    ({ id }) =>
      !rowsOf(history, id).some((row) => row.recheck === 'unchecked' && isRowOf(row, thread)),
  )
  if (!last) return ''
  if (delta?.from === last.headSha) return delta.raw ?? ''
  const push = await fetchDeltaDiff(ref, last.headSha, headSha).catch((error: unknown) => {
    if (isTransient(error)) throw error
    return null
  })
  return push?.raw ?? ''
}

/**
 * The last word on a ruling: what the reviewer has just seen, and whoever opened it again. To let go
 * of it against their word takes a line pushed since, and no model calls it wrong twice.
 */
async function weighed(
  { thread, raised }: OpenBlocker,
  ruling: Ruling,
  input: RecheckInput,
): Promise<Ruling> {
  if (ruling.outcome === 'unchecked' && raised.length > 0) return { outcome: 'raised' }
  if (!thread.isReopened || !isLetGo(ruling)) return ruling
  const { outcome, proof } = ruling
  const isRepeated = outcome === 'withdrawn' && thread.rulings?.some((r) => r.outcome === outcome)
  const isNew =
    proof && !isRepeated && isWrittenIn(await pushedSince(thread, input), proof.file, proof.line)
  return isNew ? ruling : { outcome: 'open', reason: FOR_A_PERSON }
}

/**
 * Rules on every open blocker of earlier rounds: is it settled in the code as it is now? One question
 * covers them all. Whatever goes wrong with it leaves them open, and never the review without a
 * verdict.
 */
export async function recheckBlockers(
  input: RecheckInput,
  asking: Asking,
): Promise<CheckedBlocker[]> {
  const known = new Map<OpenBlocker, Ruling>()
  const isSameCode = await sawSameCode(input)
  for (const blocker of input.blockers) {
    const ruling = knownRuling(blocker, input, isSameCode)
    if (ruling) known.set(blocker, ruling)
  }
  const waiting = input.blockers.filter((blocker) => !known.has(blocker)).sort(byUrgency)
  const due = waiting.slice(0, MAX_CHECKED)
  for (const blocker of waiting.slice(MAX_CHECKED)) {
    known.set(blocker, { outcome: 'unchecked', reason: OVER_LIMIT })
  }
  if (due.length > 0) {
    await asking.checkpoint()
    const rulings = await rulingsOn(due, input, asking)
    for (const [at, blocker] of due.entries()) {
      known.set(blocker, rulings[at] ?? { outcome: 'raised' })
    }
  }
  return Promise.all(
    input.blockers.map(async (blocker) => ({
      ...blocker,
      ruling: await weighed(blocker, known.get(blocker) ?? { outcome: 'raised' }, input).catch(
        unanswered,
      ),
    })),
  )
}
