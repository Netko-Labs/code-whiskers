import { createLogger } from '@code-whiskers/logger'
import { whiskersEnvConfig } from '@code-whiskers/whiskers-config'
import type { GithubStack } from '@code-whiskers/whiskers-domain'
import type { Octokit } from 'octokit'
import { isLeftByPause } from '../../mutations'
import { getNewestAttempt } from '../../queries'
import { isBotLogin } from '../../shared/bot'
import {
  fetchLayers,
  fetchLayersBelow,
  nameOfPull,
  octokitFor,
  type PrRef,
  stackOf,
} from '../github'
import { isRepositoryWatched } from '../watching'
import { PASSED_WHILE_PAUSED, PASSES_WHILE_PAUSED } from './constants'
import { askPull } from './pull'
import type { CheckedPull } from './types'

const logger = createLogger('whiskers-merge')

async function isPassedUnread({ ref, head }: CheckedPull): Promise<boolean> {
  const { attempt } = await getNewestAttempt(ref.owner, ref.repo, ref.prNumber)
  return attempt?.headSha === head && isLeftByPause(attempt)
}

/**
 * Why GitHub would merge without anybody having read the change, or null where it waits for that.
 * A layer takes every open one below it along.
 */
export async function unreadReason(
  ref: PrRef,
  headSha: string,
  stack: GithubStack | null,
): Promise<string | null> {
  if (!(await isRepositoryWatched(`${ref.owner}/${ref.repo}`))) return PASSES_WHILE_PAUSED
  if (await isPassedUnread({ ref, head: headSha })) return PASSED_WHILE_PAUSED
  for (const { number, head } of stack ? await fetchLayersBelow(ref, stack) : []) {
    const layer = { ref: { ...ref, prNumber: number }, head }
    if (await isPassedUnread(layer)) {
      return `${nameOfPull(layer.ref)} below it: ${PASSED_WHILE_PAUSED}`
    }
  }
  return null
}

/** Every pull request whose merge takes this one along: itself and the open layers above it. */
async function mergedWith(octokit: Octokit, ref: PrRef) {
  const pull = await askPull(octokit, ref)
  const stack = stackOf(pull)
  const layers = stack ? await fetchLayers(ref, stack) : []
  const at = layers.findIndex(({ number }) => number === ref.prNumber)
  const above = layers.slice(at + 1).filter(({ state }) => state === 'open')
  return [
    pull,
    ...(await Promise.all(
      above.map(({ number }) => askPull(octokit, { ...ref, prNumber: number })),
    )),
  ]
}

/**
 * Turns off the auto-merge that an agent had us turn on: it was to wait for a review, and nobody
 * reads this push. One that a person turned on is theirs.
 */
export async function callOffAutoMerge(ref: PrRef): Promise<void> {
  const octokit = await octokitFor(ref.owner, ref.repo)
  for (const { number, node_id: id, auto_merge: autoMerge } of await mergedWith(octokit, ref)) {
    if (!isBotLogin(autoMerge?.enabled_by?.login, whiskersEnvConfig.github.botHandle)) continue
    await octokit.graphql(
      `mutation ($id: ID!) {
        disablePullRequestAutoMerge(input: { pullRequestId: $id }) { clientMutationId }
      }`,
      { id },
    )
    logger.info({ ...ref, prNumber: number }, 'auto-merge of a coding agent called off')
  }
}
