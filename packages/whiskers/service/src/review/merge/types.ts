import type { MERGE_METHODS } from '@code-whiskers/whiskers-domain'

export type MergeMethod = (typeof MERGE_METHODS)[number]

/** How the base branch's recent history was merged: merge commits vs squashed `(#N)` commits. */
export type MergeHistory = { merges: number; squashes: number }

/** `repoAllows` are GitHub's settings; `rulesetAllows` is null where no ruleset restricts them. */
export type MethodInput = {
  repoAllows: Record<MergeMethod, boolean | undefined>
  rulesetAllows: MergeMethod[] | null
  requested?: MergeMethod
  history: MergeHistory
}

export type MethodChoice = { method: MergeMethod } | { error: string }

export type MergeOutcome =
  | { merged: true; method: MergeMethod; sha: string }
  | { isAutoMerge: true; method: MergeMethod }
  | { error: string }

/** What GitHub says about the pull request, as far as merging it goes. */
export type MergeablePull = {
  state: string
  isDraft: boolean
  mergeable: boolean | null
  mergeableState: string
  headSha: string
}

export type BaseRules = {
  /** Methods a ruleset on the base branch allows, or null when none restricts them. */
  allowed: MergeMethod[] | null
  /** Status checks the base branch requires before anything merges. */
  requiredChecks: string[]
  /** A ruleset sends every merge through GitHub's queue. The older protection does not say so. */
  hasQueue: boolean
}
