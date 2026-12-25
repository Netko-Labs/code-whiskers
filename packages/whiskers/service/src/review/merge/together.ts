import { createLogger } from '@code-whiskers/logger'
import { type GithubStack, PullRequestRefSchema } from '@code-whiskers/whiskers-domain'
import type { Octokit } from 'octokit'
import { messageOf } from '../../shared/errors'
import { fetchLayers, nameOfPull, type PrRef } from '../github'
import { inTime } from '../in-time'
import { stackReadiness } from '../readiness'
import { isTransient } from '../retry'
import { mergeInBackground } from './background'
import { objectionTo } from './cleared'
import {
  IN_QUEUE,
  JUST_MERGED,
  MAYBE_UNDER_WAY,
  REFUSED,
  REFUSED_EARLIER,
  TOO_SLOW,
  TOO_SLOW_FOR_ALL,
  UNCOUNTED,
  UNDER_WAY,
} from './constants'
import { askPull, mergeablePull, mergeCommitOf } from './pull'
import type { CheckedPull, JointOrder, MergeOutcome } from './types'
import { blockedReason } from './utils'

const logger = createLogger('whiskers-merge')

/** The open layers below a pull request at the commits that were checked, or `why` none is merged. */
async function layersToMerge(
  ref: PrRef,
  { stack, head, until }: JointOrder,
): Promise<{ below: CheckedPull[]; why?: string }> {
  if (!stack) return { below: [] }
  const seen = await inTime(stackReadiness(ref, stack, head), until - Date.now()).catch(
    (error: unknown) => {
      if (Date.now() < until) throw error
      return null
    },
  )
  if (!seen) return { below: [], why: TOO_SLOW_FOR_ALL }
  const held = seen.below.find(({ isReady }) => !isReady)
  if (held) return { below: [], why: `${held.pr} below it is not ready; ask merge_readiness why` }
  const below = seen.below.map((layer) => ({
    ref: PullRequestRefSchema.parse(layer.pr),
    head: layer.head,
  }))
  return { below }
}

/** What somebody pushed, closed or decided while the rest was checked. */
async function whyNotNow(
  octokit: Octokit,
  { ref, head }: CheckedPull,
  { hasQueue, until }: JointOrder,
): Promise<string | null> {
  const objection = await objectionTo(ref, head, until - Date.now())
  // Last, for this is what nobody may change any more. It also says best why a verdict fell.
  const pull = await askPull(octokit, ref)
  if (pull.merged) return JUST_MERGED
  return blockedReason({ ...mergeablePull(pull), hasQueue }, head) ?? objection
}

/** Why none of them is merged now, the lowest that is held first; null when all may be. */
async function whyNone(
  octokit: Octokit,
  all: CheckedPull[],
  order: JointOrder,
): Promise<string | null> {
  const reasons = await Promise.all(all.map((pull) => whyNotNow(octokit, pull, order)))
  const isLate = Date.now() >= order.until
  const below = all.slice(0, -1)
  for (const [index, reason] of reasons.entries()) {
    if (!reason || (isLate && reason === UNCOUNTED)) continue
    const layer = below[index]
    return layer ? `${nameOfPull(layer.ref)} below it: ${reason}` : reason
  }
  if (!isLate) return null
  return below.length > 0 ? TOO_SLOW_FOR_ALL : TOO_SLOW
}

/** Names what GitHub merged at another commit than the one that was checked, should it ever do so. */
async function mergedElsewhere(
  ref: PrRef,
  stack: GithubStack,
  all: CheckedPull[],
): Promise<string | undefined> {
  const layers = await fetchLayers(ref, stack).catch(() => [])
  const headOf = new Map(layers.map(({ number, head }) => [number, head.sha]))
  const moved = all.filter(({ ref: own, head }) => (headOf.get(own.prNumber) ?? head) !== head)
  if (moved.length === 0) return undefined
  const names = moved.map(({ ref: own }) => nameOfPull(own)).join(', ')
  return `GitHub merged ${names} at a commit that came after the check: have a person look at it`
}

/**
 * Merges a layer and every open one below it, or hands a pull request to the merge queue: GitHub's
 * direct merge does neither. All of them are checked here, and only what was checked gets in. The
 * merge is bound to the head of the layer that was asked for, which has the checked commit of each
 * one below. When one of those is pushed to afterwards, the stack is no longer linear, and GitHub
 * merges none of it.
 */
export async function mergeTogether(
  octokit: Octokit,
  ref: PrRef,
  order: JointOrder,
): Promise<MergeOutcome> {
  const { stack, head } = order
  const checked = await layersToMerge(ref, order)
  const all = [...checked.below, { ref, head }]
  const pullRequests = all.map((pull) => nameOfPull(pull.ref))
  const why = checked.why ?? (await whyNone(octokit, all, order))
  if (why) {
    // The merge an earlier call began goes on without it, and may have ended meanwhile.
    const sha = await mergeCommitOf(octokit, ref)
    return sha ? { merged: true, sha, pullRequests } : { error: why }
  }
  try {
    const { status, details, isEarlier } = await mergeInBackground(octokit, ref, order)
    logger.info({ ...ref, stack: stack?.number, pullRequests, status }, 'merge for a coding agent')
    if (status === 'failed') {
      const refused = isEarlier ? REFUSED_EARLIER : REFUSED
      return { error: `${refused}: ${details.message ?? 'it did not say why'}` }
    }
    if (status === 'pending') return { merged: false, isInQueue: false, note: UNDER_WAY }
    if (status === 'enqueued') return { merged: false, isInQueue: true, note: IN_QUEUE }
    const note = stack ? await mergedElsewhere(ref, stack, all) : undefined
    if (note) logger.error({ ...ref, pullRequests }, note)
    return { merged: true, sha: details.sha ?? null, pullRequests, ...(note && { note }) }
  } catch (error) {
    if (isTransient(error)) return { merged: false, isInQueue: false, note: MAYBE_UNDER_WAY }
    return { error: `${REFUSED}: ${messageOf(error)}` }
  }
}
