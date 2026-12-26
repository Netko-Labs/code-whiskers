import type { LlmFinding, LlmRecheck } from '@code-whiskers/whiskers-domain'
import type { WebhookDelivery } from '../../../src/review/run/types'

export type FakePull = {
  owner: string
  repo: string
  number: number
  repositoryId: number
  title: string
  head: string
  base: string
  state: 'open' | 'closed'
  isMerged: boolean
  isDraft: boolean
  updatedAt: Date
  stack?: FakeLayer
  diff?: string
  /** What its last push brought, where that matters. */
  push?: string
  /** How many it adds, where that matters: GitHub shows no diff past 20,000. */
  lines?: number
}

/** Its place in a stack, 1 at the bottom, and since when. */
export type FakeLayer = { number: number; position: number; base: string; joinedAt: Date }

export type FakeCheck = {
  id: number
  name: string
  headSha: string
  /** The pull request it was opened for; none in a run that a test puts there by itself. */
  about?: string
  status: string
  conclusion: string | null
  /** In seconds; GitHub takes the time it is told, or else the moment it is told. */
  startedAt?: number
  endedAt?: number | null
  detailsUrl: string | null
  output: { title: string; summary: string; text?: string } | null
}

export type FakeReview = {
  number: number
  commit: string
  state: string
  body: string
  at?: Date
}

/**
 * Calls whose `METHOD /path` matches get this status, `times` times; null: no answer, ever. With
 * `isDone` GitHub has done what they ask for all the same.
 */
export type Refusal = { calls: RegExp; status: number | null; times: number; isDone?: boolean }

/** Something that happens while GitHub answers the first call whose `METHOD /path` matches. */
export type Coincidence = { calls: RegExp; happen: () => Promise<unknown> }

export type FakeGithub = {
  pulls: FakePull[]
  checks: FakeCheck[]
  /** All runs of a commit as they were after each change to one of them. */
  checkHistory: FakeCheck[][]
  comments: { number: number; body: string }[]
  reviews: FakeReview[]
  deliveries: WebhookDelivery[]
  redelivered: (number | bigint)[]
  refusals: Refusal[]
  coincidences: Coincidence[]
  /** Every `METHOD /path` that was asked. */
  calls: string[]
  /** Files GitHub's compare names between two commits. */
  changedFiles: string[]
  /** Pushes are forced: the commit read last is no longer in the branch. */
  isRewritten: boolean
  /** A merge of the base branch is among what they bring. */
  hasMerge: boolean
  /** The tree of a commit, which has one of its own unless it is named here. */
  trees: Record<string, string>
}

export type FakeModel = {
  /** What each paid call that reads a diff was asked, oldest first. */
  prompts: string[]
  /** What each paid call about the blockers left open was asked, and what it is answered. */
  questions: string[]
  rules: (question: string) => LlmRecheck
  findings: LlmFinding[]
  /** Calls to refuse before one is answered. */
  failures: number
  cost: number | undefined
  /** From now on calls wait for `release`, or for what this returns, which lets go of them alone. */
  hold: () => () => void
  release: () => void
}
