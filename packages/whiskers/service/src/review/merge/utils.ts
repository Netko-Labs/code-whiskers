import { MERGE_METHODS } from '@code-whiskers/whiskers-domain'
import { isTransient } from '../retry'
import { BLOCKED_REASONS, MERGEABLE_STATES } from './constants'
import type { MergeablePull, MergeHistory, MethodChoice, MethodInput } from './types'

const SQUASH_SUBJECT = /\(#\d+\)$/

/** Merge commits have two parents; GitHub's squash commits end their subject with `(#N)`. */
export function historyOf(commits: { parents: unknown[]; message: string }[]): MergeHistory {
  return commits.reduce<MergeHistory>(
    (tally, commit) => {
      if (commit.parents.length > 1) tally.merges += 1
      else if (SQUASH_SUBJECT.test(commit.message.split('\n')[0]?.trim() ?? '')) tally.squashes += 1
      return tally
    },
    { merges: 0, squashes: 0 },
  )
}

/**
 * The method this repository merges with. GitHub's settings and the base branch's rulesets say
 * what is allowed; one allowed method is the answer, several are settled by the caller's choice,
 * then by what the history shows.
 */
export function pickMergeMethod(input: MethodInput): MethodChoice {
  const allowed = MERGE_METHODS.filter(
    (method) =>
      input.repoAllows[method] !== false &&
      (input.rulesetAllows === null || input.rulesetAllows.includes(method)),
  )
  if (allowed.length === 0) return { error: 'this repository allows no merge method' }
  if (input.requested) {
    return allowed.includes(input.requested)
      ? { method: input.requested }
      : {
          error: `this repository does not allow ${input.requested}; it allows ${allowed.join(', ')}`,
        }
  }
  const [only] = allowed
  if (only && allowed.length === 1) return { method: only }
  const { merges, squashes } = input.history
  if (merges > squashes && allowed.includes('merge')) return { method: 'merge' }
  if (squashes > merges && allowed.includes('squash')) return { method: 'squash' }
  return {
    error: `this repository allows ${allowed.join(', ')} and its history does not settle it; pass method`,
  }
}

/**
 * Asks for a merge, and again when GitHub broke. Octokit repeats what GitHub refuses as well, for
 * fourteen seconds that no caller has, so its own repeats have to be off in what is asked here.
 */
export const askTwice = <T>(ask: () => Promise<T>): Promise<T> =>
  ask().catch((error: unknown) => {
    if (!isTransient(error)) throw error
    return ask()
  })

/** Why GitHub would not merge this pull request now, or null when it would. */
export function blockedReason(pull: MergeablePull, expectedHead?: string): string | null {
  if (pull.state !== 'open') return 'the pull request is not open'
  if (pull.isDraft) return BLOCKED_REASONS.draft ?? 'draft'
  if (expectedHead && !pull.headSha.startsWith(expectedHead))
    return 'a newer commit was pushed after the review; wait for its review'
  if (pull.mergeable === null) return BLOCKED_REASONS.unknown ?? 'unknown'
  if (MERGEABLE_STATES.has(pull.mergeableState) && pull.mergeable) return null
  if (pull.hasQueue && pull.mergeableState === 'blocked') return null
  return BLOCKED_REASONS[pull.mergeableState] ?? `GitHub says ${pull.mergeableState}`
}
