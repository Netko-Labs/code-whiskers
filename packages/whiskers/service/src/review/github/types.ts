import type { Octokit } from 'octokit'
import type { HttpFailure } from '../../shared/errors'
import type { PostedVerdict } from '../types'

export interface PrRef {
  owner: string
  repo: string
  prNumber: number
}

export type Repository = Pick<PrRef, 'owner' | 'repo'>

export interface PrHead {
  sha: string
  baseSha: string
  branch: string
  state: string
  title: string
  body: string
  author: string | null
  additions: number
  deletions: number
}

/**
 * The bot's last verdict on a pull request. One from before that joined its stack is listed like any
 * other, and not counted.
 */
export type OwnVerdict = {
  verdict: PostedVerdict
  isCounted: boolean
}

/** One page of a list, with GitHub's links to the others. */
export interface ListPage<T> {
  data: T[]
  headers?: { link?: string }
}

/** Something somebody wrote on a pull request, and when. */
type Said = { author: string; body: string; at?: string }

export interface PrConversation {
  /** GitHub did not answer for part of it. */
  isUnread?: boolean
  /** Reviews and their state, e.g. `CHANGES_REQUESTED`. */
  verdicts: (Said & { state: string })[]
  /** Top-level PR comments. */
  discussion: Said[]
  /** Inline thread comments. Replies are read from the thread ledger instead. */
  inline: (Said & { path: string; line: number | null; isReply?: boolean })[]
}

export interface CheckOutput {
  title: string
  summary: string
  text?: string
  annotations: Array<{
    path: string
    start_line: number
    end_line: number
    annotation_level: 'notice' | 'warning' | 'failure'
    message: string
  }>
}

/** Someone on GitHub as a webhook, a comment or a reaction describes them. */
export type GithubActor = {
  login: string | null | undefined
  association?: string | null
  isBot?: boolean
}

export type AskInsider = (ref: Repository, actor: GithubActor) => Promise<boolean>

export type CachedPermission = {
  canWrite: boolean
  at: number
}

/** The App on one account, as GitHub named it at `confirmedAt`, and the events it is sent there. */
export type Installation = {
  id: number
  octokit: Octokit
  events: ReadonlySet<string>
  confirmedAt: number
}

/** A request as the code names it, with `{owner}` and the like still in its path. */
export type RequestedRoute = { method: string; url: string }

/** What GitHub answers one of `SIGNED_WRITES` with: a check names the App, all else its account. */
export type Signed = {
  app?: { slug?: string } | null
  user?: { login?: string; type?: string } | null
}

/** What Octokit throws, as far as it is read. */
export type FailedRequest = HttpFailure & {
  message?: string
  request?: { url?: string }
  response?: { headers?: QuotaHeaders }
}

export type QuotaHeaders = Readonly<Record<string, string | number | undefined>>

export type Quota = {
  limit: number
  remaining: number
  resetsAt: number
}

export type ConditionalHeaders = { 'if-none-match'?: string }

export type TaggedAnswer<Data> = {
  data: Data
  headers?: { etag?: string }
}

export type KeptAnswer = {
  etag: string
  value: unknown
}

/** A review comment as GitHub sends it, in an answer as in an event. */
export type ReviewComment = {
  id: number | bigint
  path: string
  body: string
  created_at?: string
  in_reply_to_id?: number | bigint | null
  start_line?: number | null
  original_start_line?: number | null
  line?: number | null
  original_line?: number | null
  user?: { login?: string } | null
}

/**
 * The first comment of a review thread, where GitHub attaches every reply. `isOutdated`: the lines
 * it was written on have changed since, so its numbers are those of an earlier commit.
 */
export type ThreadRoot = {
  id: number
  path: string
  startLine: number | null
  line: number | null
  isOutdated: boolean
  body: string
  author: string
  /** The title of the finding it raises; null on a thread a person opened. */
  finding: string | null
}

/** Who asked the bot for something, and on which thread: null in the conversation. */
export type Asked = {
  author: string
  /** A coding agent asks, through studio's MCP; `author` is what it calls itself. */
  isAgent?: boolean
  thread: Pick<ThreadRoot, 'id'> | null
}

/** What was asked, and all any command needs to know of where. GitHub may tell days after `saidAt`. */
export type BotRequest = Asked & {
  thread: ThreadRoot | null
  body: string
  saidAt?: string
}

/** A layer that is merged with one above it; `position` counts the merged ones too, 1 at the bottom. */
export type LayerBelow = { number: number; position: number; head: string }

export type StackEventsPage = {
  repository: { pullRequest: { timelineItems: { nodes: { createdAt: string }[] } } }
}

export type ReviewThreadsPage = {
  repository: {
    pullRequest: {
      reviewThreads: {
        pageInfo: { hasNextPage: boolean; endCursor: string | null }
        nodes: Array<{ id: string; comments: { nodes: Array<{ databaseId: number | null }> } }>
      }
    }
  }
}
