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

/** Why an agent gets no auto-merge where the branch requires the check: it passes unread. */
export const PASSES_WHILE_PAUSED =
  'reviews are paused for this repository, so auto-merge would not wait for one; hand over to a person'
export const PASSED_WHILE_PAUSED =
  'reviews were paused when this commit was due, so auto-merge would not wait for one; call request_review first'

export const GRAPHQL_METHOD = { merge: 'MERGE', squash: 'SQUASH', rebase: 'REBASE' } as const

/** How long a merge waits for decisions to be counted. Studio hangs up after forty seconds. */
export const COUNTING_MS = 20_000
export const UNCOUNTED =
  'what people decided about its findings is not counted yet; call again in a minute'

/** In GitHub's refusal of a direct merge: "Changes must be made through the merge queue". */
export const QUEUE_REFUSAL = /merge queue/i

/**
 * How long a call has to merge a whole stack. The decisions about each layer are a GraphQL question,
 * and Octokit lets one of those through in a second.
 */
export const MERGE_ANSWER_MS = 35_000
export const MERGE_POLL_MS = 1_500

export const JUST_MERGED = 'it was merged a moment ago; call again in a minute'
export const REFUSED = 'GitHub refused the merge'
export const REFUSED_EARLIER = `${REFUSED} an earlier call began; call again once this is settled`
export const UNDER_WAY =
  'GitHub is merging it, which takes a while; ask merge_readiness in a minute whether it is merged, and merge_pr again if it is not'
export const MAYBE_UNDER_WAY =
  'GitHub did not say whether it took the merge; ask merge_readiness in a minute before you try again'
export const IN_QUEUE =
  'it is in the merge queue, not merged: GitHub merges it once the checks of the queue pass, and merge_readiness says so then; if the queue drops it, its timeline on GitHub says why: settle that before you call merge_pr again'
export const WITH_LAYERS_BELOW =
  'GitHub merges it with every open layer below it, once the required checks of all of them pass'
export const TOO_SLOW =
  'GitHub took too long to answer, so nothing was merged; call again in a minute'
export const TOO_SLOW_FOR_ALL = `${TOO_SLOW}, or merge a lower layer first`
