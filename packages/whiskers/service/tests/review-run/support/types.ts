import type { LlmFinding } from '@code-whiskers/whiskers-domain'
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
}

export type FakeCheck = {
  id: number
  name: string
  headSha: string
  status: string
  conclusion: string | null
  detailsUrl: string | null
  output: { title: string; summary: string } | null
}

export type FakeReview = { number: number; commit: string; state: string; body: string }

/** Calls whose `METHOD /path` matches get this status, `times` times; null: no answer, ever. */
export type Refusal = { calls: RegExp; status: number | null; times: number }

/** Something that happens while GitHub answers the first call whose `METHOD /path` matches. */
export type Coincidence = { calls: RegExp; happen: () => Promise<unknown> }

export type FakeGithub = {
  pulls: FakePull[]
  checks: FakeCheck[]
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
}

export type FakeModel = {
  /** What each paid call was asked, oldest first. */
  prompts: string[]
  findings: LlmFinding[]
  /** Calls to refuse before one is answered. */
  failures: number
  cost: number | undefined
  /** From now on calls wait for `release`. */
  hold: () => void
  release: () => void
}
