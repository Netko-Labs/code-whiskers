import type { PrRef } from '../review'

export type ReactionCommand = 'ignore' | 'fix' | 'explain'

export type ReactionContent = '-1' | 'rocket' | 'confused'

/** The slice of a GitHub review comment the scan reads. */
export type ScannedComment = {
  id: number
  inReplyToId: number | null
  author: string
  path: string
  line: number | null
  body: string
  reactions: Partial<Record<ReactionContent, number>>
}

export type PendingReaction = {
  rootId: number
  path: string
  line: number | null
  content: ReactionContent
  command: ReactionCommand
}

export type ActivePullRequest = {
  owner: string
  repo: string
  prNumber: number
}

export type ResolvedThreads = {
  repository: {
    pullRequest: { reviewThreads: { nodes: { id: string; isResolved: boolean }[] } }
  }
}

export type ThreadWatch = {
  eventArrived: () => void
  /** `hasFindings`: whether a conversation of the reviewer's is there to be resolved. */
  look: (ref: PrRef, hasFindings: boolean) => Promise<void>
}
