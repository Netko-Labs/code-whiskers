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
  sameRepo: boolean
  state: string
  title: string
  body: string
  author: string | null
  additions: number
  deletions: number
}

export interface PrConversation {
  /** Latest state per human reviewer, e.g. `CHANGES_REQUESTED`. */
  verdicts: { author: string; state: string; body: string }[]
  /** Top-level PR comments. */
  discussion: { author: string; body: string }[]
  /** Inline thread comments, newest last. Replies are read from the thread ledger instead. */
  inline: { author: string; path: string; line: number | null; body: string; isReply?: boolean }[]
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
}

/** Who asked the bot for something, and where: on a comment of a thread, or in the conversation. */
export type Asked = {
  commentId: number | null
  author: string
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
