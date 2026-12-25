import type {
  GithubMerge,
  GithubStack,
  LoopVerdict,
  MERGE_METHODS,
} from '@code-whiskers/whiskers-domain'
import type { PrRef } from '../github'
import type { LoopReadiness } from '../types'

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
  | { isAutoMerge: true; method: MergeMethod; note?: string }
  /** Through a stack or a queue: `pullRequests` are all that went in, the lowest first. */
  | { merged: true; sha: string | null; pullRequests: string[]; note?: string }
  /** GitHub is still at it, or it waits in the merge queue; the note says what to do. */
  | { merged: false; isInQueue: boolean; note: string }
  | { error: string }

/**
 * A merge GitHub does in the background: `head` is the commit that was checked, and whoever asked
 * waits `until` then. Without a method GitHub takes the one of the merge queue.
 */
export type MergeOrder = { head: string; method?: MergeMethod; until: number }

/** `isEarlier`: a call before this one asked for it, and what it was refused for may be mended. */
export type BackgroundMerge = GithubMerge & { isEarlier?: boolean }

/** With all that goes in at once: every open layer below it in its `stack`. */
export type JointOrder = MergeOrder & { stack: GithubStack | null; hasQueue: boolean }

export type CheckedPull = { ref: PrRef; head: string }

/** A pull request that is merged with the one above it. `verdict`: null before its first review. */
export type LayerReadiness = Omit<
  LoopReadiness,
  'reviewedHead' | 'verdict' | 'round' | 'restsOn' | 'stack'
> & {
  position: number
  verdict: LoopVerdict | null
  /** The layer above has its newest commit. GitHub merges no stack where one lacks it. */
  isInLayerAbove: boolean
}

export type StackReadiness = {
  number: number
  position: number | null
  /** The branch the whole stack goes to. */
  base: string
  /** What is merged with this layer, the lowest first. */
  below: LayerReadiness[]
}

/** `isLayer`: every open layer below it is to be merged with it. */
export type AutoMerge = { nodeId: string; method: MergeMethod; head: string; isLayer: boolean }

/** What GitHub says about the pull request, as far as merging it goes. */
export type MergeablePull = {
  state: string
  isDraft: boolean
  mergeable: boolean | null
  mergeableState: string
  headSha: string
  /** The branch takes no direct merge, so that GitHub calls this one blocked says nothing. */
  hasQueue?: boolean
}

export type BaseRules = {
  /** Methods a ruleset on the base branch allows, or null when none restricts them. */
  allowed: MergeMethod[] | null
  /** Status checks the base branch requires before anything merges. */
  requiredChecks: string[]
  /** A ruleset sends every merge through GitHub's queue. The older protection does not say so. */
  hasQueue: boolean
}
