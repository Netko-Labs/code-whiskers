import type { PrRef, ReviewComment, ThreadRoot } from '../review'

export type ReactionCommand = 'ignore' | 'fix' | 'explain'

export type ReactionContent = '-1' | 'rocket' | 'confused'

/** A review comment as GitHub lists it. */
export type ListedComment = ReviewComment & {
  reactions?: Partial<Record<ReactionContent, number>>
}

/**
 * The slice of a GitHub review comment the scan reads. What opens a thread, `inReplyToId` null, is
 * all a command needs to know of it.
 */
export type ScannedComment = ThreadRoot & {
  inReplyToId: number | null
  reactions: Partial<Record<ReactionContent, number>>
}

export type PendingReaction = {
  thread: ThreadRoot
  content: ReactionContent
  command: ReactionCommand
}

export type GivenReaction = {
  id: string
  login: string | undefined
  isBot: boolean
}

/** What the last look at a pull request found, and when that pass began. */
export type Look = {
  at: number
  hasFindings: boolean
}

/** `hasFindings`: whether a conversation of the reviewer's is there to be resolved. */
export type LookedAt = {
  ref: PrRef
  hasFindings: boolean
}

/** A conversation as a mere look sees it. */
export type SeenThread = {
  id: string
  isResolved: boolean
}

/** GitHub's answer to one question about many pull requests, by the names the question gave them. */
export type ResolvedThreads = Record<
  string,
  { pullRequest: { reviewThreads: { nodes: SeenThread[] } } | null } | null
>

/** `mayAsk`: whether GitHub may be asked for more now; those not reached wait for the next look. */
export type ThreadWatch = {
  eventArrived: () => void
  look: (pulls: LookedAt[], mayAsk?: () => boolean) => Promise<void>
}
