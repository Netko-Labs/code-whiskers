import { applyDecision, octokitFor, type PrRef } from '../review'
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

/**
 * Notices resolved and reopened conversations without thread events. The first look at a pull
 * request always weighs it again: nobody repeats what they told a worker being replaced.
 */
export function createThreadWatch(): ThreadWatch {
  const lastSeen = new Map<string, string>()
  let isSubscribed = false
  return {
    eventArrived() {
      isSubscribed = true
    },
    async look(ref) {
      const key = `${ref.owner}/${ref.repo}#${ref.prNumber}`
      const before = lastSeen.get(key)
      if (isSubscribed && before !== undefined) return
      const resolved = await resolvedThreads(ref)
      lastSeen.set(key, resolved)
      if (before !== resolved) await applyDecision(ref)
    },
  }
}

export const threadWatch = createThreadWatch()

export function threadEventArrived(): void {
  threadWatch.eventArrived()
}
