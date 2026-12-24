import { getNewestAttempt } from '../queries'
import { applyDecision, confirmEnding, octokitFor, type PrRef } from '../review'
import { MAX_WATCHED_THREADS, RESOLVED_QUERY } from './constants'
import type { ResolvedThreads, ThreadWatch } from './types'

async function resolvedThreads({ owner, repo, prNumber }: PrRef): Promise<string> {
  const octokit = await octokitFor(owner, repo)
  const { repository }: ResolvedThreads = await octokit.graphql(RESOLVED_QUERY, {
    owner,
    repo,
    pr: prNumber,
    size: MAX_WATCHED_THREADS,
  })
  return repository.pullRequest.reviewThreads.nodes
    .flatMap(({ id, isResolved }) => (isResolved ? [id] : []))
    .join()
}

async function isClosed({ owner, repo, prNumber }: PrRef): Promise<boolean> {
  const { pull } = await getNewestAttempt(owner, repo, prNumber)
  return pull !== null && pull.state !== 'open'
}

/**
 * Notices resolved and reopened conversations without thread events. The first look at a pull
 * request always weighs it again and puts its check right: nobody repeats what they told a worker
 * being replaced, nor what that worker could not tell GitHub.
 */
export function createThreadWatch(): ThreadWatch {
  const lastSeen = new Map<string, string>()
  let isSubscribed = false
  return {
    eventArrived() {
      isSubscribed = true
    },
    async look(ref, hasFindings) {
      const key = `${ref.owner}/${ref.repo}#${ref.prNumber}`
      const before = lastSeen.get(key)
      if (before !== undefined && (isSubscribed || !hasFindings)) return
      // No decision counts there any more, and every question takes the turn of a write.
      if (await isClosed(ref)) return
      const resolved = hasFindings ? await resolvedThreads(ref) : ''
      if (before === undefined) await confirmEnding(ref)
      lastSeen.set(key, resolved)
      if (before !== resolved) await applyDecision(ref)
    },
  }
}

export const threadWatch = createThreadWatch()

export function threadEventArrived(): void {
  threadWatch.eventArrived()
}
