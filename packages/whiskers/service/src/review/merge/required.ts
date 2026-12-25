import { hasGithubApp } from '../../github-access'
import { getPullRequest, getPullRequestsSharing } from '../../queries'
import { CHECK_NAME } from '../constants'
import { octokitFor, type PrRef, stackOf } from '../github'
import { isTransient } from '../retry'
import { baseRules } from './merge'
import { askPull } from './pull'

/** A plan without rules, or a branch out of our sight, says so for good. */
function noRules(error: unknown): never[] {
  if (isTransient(error)) throw error
  return []
}

async function isRequiredFor(ref: PrRef): Promise<boolean> {
  const pull = await getPullRequest(ref)
  if (!pull?.baseRef) return false
  const octokit = await octokitFor(ref.owner, ref.repo)
  // The branch of the layer below has no rules: what counts is where the whole stack goes.
  const stack = pull.stackNumber === null ? null : stackOf(await askPull(octokit, ref))
  const { requiredChecks } = await baseRules(octokit, ref, stack?.base.ref ?? pull.baseRef, noRules)
  return requiredChecks.includes(CHECK_NAME)
}

/**
 * Whether GitHub merges a pull request only once our check on this commit has passed: this one, or
 * another open one with the same head, which has the same check. Throws while GitHub does not say: a
 * merge would wait for ever on a guess that it is not.
 */
export async function isCheckRequired(ref: PrRef, headSha: string): Promise<boolean> {
  if (!hasGithubApp()) return false
  for (const pull of await getPullRequestsSharing(ref, headSha)) {
    if (await isRequiredFor(pull)) return true
  }
  return false
}
