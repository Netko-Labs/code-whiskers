import {
  type GithubLayer,
  GithubPullRequestSchema,
  type GithubStack,
  GithubStackLayersSchema,
} from '@code-whiskers/whiskers-domain'
import { octokitFor } from './client'
import type { LayerBelow, PrRef, StackEventsPage } from './types'

const StackedPullSchema = GithubPullRequestSchema.pick({ stack: true })

/** The stack GitHub names in an answer about a pull request; null for one that stands alone. */
export const stackOf = (pull: object): GithubStack | null =>
  StackedPullSchema.parse(pull).stack ?? null

/** Every pull request of a stack, the lowest first, with those that were merged or closed. */
export async function fetchLayers(
  { owner, repo }: PrRef,
  { number }: Pick<GithubStack, 'number'>,
): Promise<GithubLayer[]> {
  const octokit = await octokitFor(owner, repo)
  const { data } = await octokit.request('GET /repos/{owner}/{repo}/stacks/{stack_number}', {
    owner,
    repo,
    stack_number: number,
  })
  return GithubStackLayersSchema.parse(data).pull_requests
}

/**
 * The pull requests GitHub merges with this one, the lowest first: every open one below it. One that
 * was closed is among them while another is built on its branch, for its commits go in all the same.
 */
export async function fetchLayersBelow(
  ref: PrRef,
  stack: Pick<GithubStack, 'number'>,
): Promise<LayerBelow[]> {
  const layers = await fetchLayers(ref, stack)
  const at = layers.findIndex(({ number }) => number === ref.prNumber)
  const own = layers[at]
  if (!own) throw new Error(`stack #${stack.number} does not list it`)
  const builtOn = new Set([own.base.ref])
  const below: LayerBelow[] = []
  for (let index = at - 1; index >= 0; index -= 1) {
    const layer = layers[index]
    if (!layer || layer.merged_at) continue
    if (layer.state !== 'open' && !builtOn.has(layer.head.ref)) continue
    builtOn.add(layer.base.ref)
    below.unshift({ number: layer.number, position: index + 1, head: layer.head.sha })
  }
  return below
}

/** Whether all of `commit` is in `head`. */
export async function hasCommit(
  { owner, repo }: PrRef,
  head: string,
  commit: string,
): Promise<boolean> {
  const octokit = await octokitFor(owner, repo)
  const { data } = await octokit.request('GET /repos/{owner}/{repo}/compare/{basehead}', {
    owner,
    repo,
    basehead: `${commit}...${head}`,
    // The first page has up to 300 files with their patches, and the others none.
    per_page: 1,
    page: 2,
  })
  return data.behind_by === 0
}

/** When the pull request joined its stack, the last time if there were more; null when GitHub names none. */
export async function joinedStackAt({ owner, repo, prNumber }: PrRef): Promise<Date | null> {
  const octokit = await octokitFor(owner, repo)
  const page: StackEventsPage = await octokit.graphql(
    `query($owner: String!, $repo: String!, $pr: Int!) {
      repository(owner: $owner, name: $repo) {
        pullRequest(number: $pr) {
          timelineItems(itemTypes: [ADDED_TO_STACK_EVENT], last: 1) {
            nodes { ... on AddedToStackEvent { createdAt } }
          }
        }
      }
    }`,
    { owner, repo, pr: prNumber },
  )
  const [joined] = page.repository.pullRequest.timelineItems.nodes
  return joined ? new Date(joined.createdAt) : null
}
