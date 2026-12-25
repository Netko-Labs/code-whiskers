import { createLogger } from '@code-whiskers/logger'
import {
  applyDecision,
  closerOf,
  confirmEnding,
  isCountOutdated,
  isSubscribed,
  octokitFor,
  type PrRef,
  type SeenThread,
} from '../review'
import { MAX_WATCHED_THREADS, PULLS_PER_QUESTION } from './constants'
import type { ResolvedThreads, ThreadWatch } from './types'
import { nameOf } from './utils'

const logger = createLogger('whiskers-reactions')
const THREAD_EVENT = 'pull_request_review_thread'

/** One question for many pull requests of one account costs what it costs for one. */
function questionAbout(refs: PrRef[]) {
  const names = refs.map((_, at) => `$owner${at}: String!, $repo${at}: String!, $pr${at}: Int!`)
  const parts = refs.map(
    (_, at) => `pull${at}: repository(owner: $owner${at}, name: $repo${at}) {
      pullRequest(number: $pr${at}) {
        reviewThreads(last: ${MAX_WATCHED_THREADS}) { nodes { id isResolved resolvedBy { login } } }
      }
    }`,
  )
  const variables = refs.flatMap(({ owner, repo, prNumber }, at) => [
    [`owner${at}`, owner],
    [`repo${at}`, repo],
    [`pr${at}`, prNumber],
  ])
  return {
    query: `query ResolvedThreads(${names.join(', ')}) {\n${parts.join('\n')}\n}`,
    variables: Object.fromEntries(variables) as Record<string, string | number>,
  }
}

/** A pull request GitHub says nothing of, as one that was moved away, does not spoil the others. */
async function ask(refs: PrRef[], [first] = refs): Promise<ResolvedThreads> {
  if (!first) return {}
  const octokit = await octokitFor(first.owner, first.repo)
  const { query, variables } = questionAbout(refs)
  try {
    return await octokit.graphql<ResolvedThreads>(query, variables)
  } catch (error) {
    const { data } = error as { data?: ResolvedThreads | null }
    if (!data) throw error
    return data
  }
}

/** The conversations of each pull request, by its name; `refs` belong to one account. */
async function threadsOn(refs: PrRef[]): Promise<Map<string, SeenThread[]>> {
  const seen = new Map<string, SeenThread[]>()
  for (let from = 0; from < refs.length; from += PULLS_PER_QUESTION) {
    const asked = refs.slice(from, from + PULLS_PER_QUESTION)
    const answer = await ask(asked)
    asked.forEach((ref, at) => {
      const threads = answer[`pull${at}`]?.pullRequest?.reviewThreads.nodes
      if (threads) seen.set(nameOf(ref), threads)
    })
  }
  return seen
}

/** Opened and resolved again by somebody else is a change: whether it counts depends on who did it. */
const resolvedAmong = (threads: SeenThread[]) =>
  threads.flatMap((one) => (one.isResolved ? [`${one.id} ${closerOf(one)}`] : [])).join()

/**
 * Notices resolved and reopened conversations where GitHub sends no thread events. The first look at
 * a pull request always weighs it again and puts its check right: nobody repeats what they told a
 * worker being replaced, nor what that worker could not tell GitHub.
 */
export function createThreadWatch(): ThreadWatch {
  const lastSeen = new Map<string, string>()
  let hasEvents = false

  async function compare(ref: PrRef, threads: SeenThread[] | undefined): Promise<void> {
    const name = nameOf(ref)
    const before = lastSeen.get(name)
    const now = threads ? resolvedAmong(threads) : (before ?? '')
    if (before === now && !isCountOutdated(ref, threads ?? [])) return
    if (before === undefined) await confirmEnding(ref)
    lastSeen.set(name, now)
    await applyDecision(ref)
  }

  return {
    eventArrived() {
      hasEvents = true
    },
    async look(pulls, mayAsk = () => true) {
      const watched = pulls.filter(
        ({ ref, hasFindings }) => hasFindings && !hasEvents && !isSubscribed(ref, THREAD_EVENT),
      )
      const threads = await threadsOn(watched.map(({ ref }) => ref))
      for (const { ref } of pulls) {
        if (!mayAsk()) return
        await compare(ref, threads.get(nameOf(ref))).catch((error: unknown) => {
          const err = error instanceof Error ? error.message : String(error)
          logger.warn({ ...ref, err }, 'conversations not looked at')
        })
      }
    },
  }
}

export const threadWatch = createThreadWatch()

export function threadEventArrived(): void {
  threadWatch.eventArrived()
}
