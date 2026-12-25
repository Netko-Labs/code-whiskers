import type * as Studio from '@code-whiskers/studio-domain'
import type { FindingDecision } from '@code-whiskers/studio-service'
import type { App } from '@code-whiskers/whiskers-api'
import type { ZodType } from 'zod'
import type { Answer, Fits, Known, Reads } from './types'

type S = typeof Studio
type Routes = App['~Routes']
type Internal = Routes['internal']
type PullRequest = Routes['v1']['reviews']['pr'][':owner'][':repo'][':number']
type MergeAnswer = Answer<Internal['loop']['merge']['post']>
type Recompute = Internal['reviews']['recompute']['post']

/** What studio's server asks the worker for: settings, access, alerts, and for coding agents. */
export type StudioReads = [
  Reads<S['WhiskersHealthBodySchema'], Answer<Routes['health']['get']>>,
  Reads<S['WhiskersReviewerSchema'], Answer<Internal['reviewer']['get']>>,
  Reads<S['WhiskersReviewerTestSchema'], Answer<Internal['reviewer']['test']['post']>>,
  Reads<S['GithubAccessSchema'], Answer<Internal['github']['access']['get']>>,
  Reads<S['IssueLifecycleListSchema'], Answer<Internal['issues']['lifecycle']['post']>>,
  Reads<S['IssueDeletedSchema'], Answer<Internal['issues']['delete']['post']>>,
  Reads<S['AlertPreviewResultSchema'], Answer<Internal['alerts']['preview']['post']>>,
  Reads<S['RuleProjectListSchema'], Answer<Internal['alerts']['projects']['get']>>,
  Reads<S['LoopStatusSchema'], Answer<Internal['loop']['status']['get']>>,
  Reads<S['LoopReviewRequestSchema'], Answer<Internal['loop']['review']['post']>>,
  Reads<S['LoopReadinessSchema'], Answer<Internal['loop']['readiness']['get']>>,
  // Read without a schema, by the name of its one field.
  Reads<ZodType<unknown, { url: string }>, Answer<Internal['loop']['reply']['post']>>,
  Reads<S['LoopReviewSchema'], Answer<PullRequest['get']>>,
  Reads<S['MergeBriefSchema'], Answer<PullRequest['brief']['get']>>,
  // The agent is told what else to know after what the note of an unfinished merge says.
  Fits<{ note: string }, Known<Extract<MergeAnswer, { merged: false }>>>,
]

/** What it tells the worker, where only the status of the answer counts. A name unknown there is lost. */
export type StudioTells = [
  Fits<Recompute['body'], FindingDecision>,
  Fits<keyof Recompute['body'], keyof FindingDecision>,
]
