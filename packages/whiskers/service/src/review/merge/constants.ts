// The newest commits on the base branch read to learn how this repository merges.
export const HISTORY_DEPTH = 30

/** GitHub's own words for a merge that can go now; `unstable` is only non-required checks failing. */
export const MERGEABLE_STATES = new Set(['clean', 'has_hooks', 'unstable'])

export const BLOCKED_REASONS: Record<string, string> = {
  blocked:
    'GitHub blocks the merge: a required review, check or ruleset is not satisfied, and it will not be bypassed',
  behind: 'the branch is behind its base and the base requires it up to date; update it and push',
  dirty: 'the branch conflicts with its base; merge or rebase the base in and push',
  draft: 'the pull request is a draft',
  unknown: 'GitHub is still working out whether it can merge; call again in a few seconds',
}

/** GitHub refuses every other merge into such a branch, whatever its verdict and its checks say. */
export const QUEUE_ONLY =
  'the base branch only takes what GitHub\'s merge queue brings; add the pull request to it with `gh pr merge <number>`, or ask a person to press "Merge when ready"'
/** In GitHub's refusal: "Changes must be made through the merge queue". */
export const QUEUE_REFUSAL = /merge queue/i

export const GRAPHQL_METHOD = { merge: 'MERGE', squash: 'SQUASH', rebase: 'REBASE' } as const

/** How long a merge waits for decisions to be counted. Studio hangs up after thirty seconds. */
export const COUNTING_MS = 20_000
