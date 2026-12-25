export type ThreadComment = {
  author: { kind?: string; login: string } | null
  authorAssociation?: string | null
  body: string
  url: string
  createdAt: string
}

export type RootComment = ThreadComment & {
  reactions: { nodes: Array<{ createdAt: string; user: { login: string } | null }> }
}

export type ThreadNode = {
  id: string
  isResolved: boolean
  isOutdated: boolean
  path: string
  line: number | null
  originalLine: number | null
  resolvedBy: { login: string } | null
  root: { nodes: RootComment[] }
  latest: { nodes: ThreadComment[] }
}

/** A conversation as a mere look sees it. */
export type SeenThread = Pick<ThreadNode, 'id' | 'isResolved' | 'resolvedBy'>

export type ThreadsPage = {
  repository: {
    pullRequest: {
      reviewThreads: {
        pageInfo: { hasNextPage: boolean; endCursor: string | null }
        nodes: ThreadNode[]
      }
    }
  }
}

/** Whose word counts on a thread: the bot's own login, and the insiders by lower-case login. */
export type ThreadReader = {
  botHandle: string
  insiders: ReadonlySet<string>
}

/**
 * `unrecorded`: closed for a dismissal the console could not take, so it cannot bring it back.
 * `left_open`: the bot let go of the finding, and GitHub refused to close the thread.
 */
export type ClosingWord = {
  said: 'fixed' | 'withdrawn' | 'dismissed' | 'unrecorded' | 'restored' | 'left_open'
  at: string
}
