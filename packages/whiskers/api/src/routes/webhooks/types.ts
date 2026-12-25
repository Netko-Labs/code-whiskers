import type { ReviewComment } from '@code-whiskers/whiskers-service'

/** What GitHub sends when somebody comments. A place in the diff only comes with a review comment. */
export type CommentEvent = {
  action?: string
  comment?: ReviewComment & {
    author_association?: string
    user?: { login?: string; type?: string } | null
  }
  issue?: { number?: number; pull_request?: unknown }
  pull_request?: { number?: number }
  repository?: { name?: string; owner?: { login?: string } }
}

/** What GitHub sends when somebody resolves a conversation on the diff, or opens it again. */
export type ReviewThreadEvent = {
  action?: string
  thread?: { comments?: { user?: { login?: string } }[] }
  pull_request?: { number?: number }
  repository?: { name?: string; owner?: { login?: string } }
  sender?: { login?: string }
}
