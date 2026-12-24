import { type AskInsider, insidersAmong, isInsider, octokitFor, type PrRef } from '../github'
import type { PriorThread } from '../types'
import { MAX_PAGES, THREAD_PAGE, THREADS_QUERY } from './constants'
import { actorsOf, isOwnFinding, priorThreadOf } from './parse'
import type { ThreadNode, ThreadsPage } from './types'

async function threadNodes(ref: PrRef): Promise<ThreadNode[]> {
  const octokit = await octokitFor(ref.owner, ref.repo)
  const nodes: ThreadNode[] = []
  let cursor: string | null = null
  for (let page = 0; page < MAX_PAGES; page += 1) {
    const data: ThreadsPage = await octokit.graphql(THREADS_QUERY, {
      owner: ref.owner,
      repo: ref.repo,
      pr: ref.prNumber,
      cursor,
      size: THREAD_PAGE,
    })
    const threads = data.repository.pullRequest.reviewThreads
    nodes.push(...threads.nodes)
    if (!threads.pageInfo.hasNextPage) return nodes
    cursor = threads.pageInfo.endCursor
  }
  // Half a list is worse than none: a finding missing from it passes for one somebody deleted.
  throw new Error(`more than ${MAX_PAGES * THREAD_PAGE} conversations on the pull request`)
}

/**
 * Every inline thread CodeWhiskers opened on this PR, with whether it was resolved and what
 * insiders answered. This is the reviewer's memory: REST has no resolved flag, so it is GraphQL.
 */
export async function fetchBotThreads(
  ref: PrRef,
  botHandle: string,
  ask: AskInsider = isInsider,
): Promise<PriorThread[]> {
  const nodes = (await threadNodes(ref)).filter((node) => isOwnFinding(node, botHandle))
  const insiders = await insidersAmong(
    ref,
    nodes.flatMap((node) => actorsOf(node, botHandle)),
    ask,
  )
  return nodes.flatMap((node) => priorThreadOf(node, { botHandle, insiders }) ?? [])
}
