import type { Finding } from '@code-whiskers/whiskers-domain'
import type { PrConversation } from '../github'
import type { Suppression } from '../suppressions'
import type { PriorThread } from '../types'

export type PrContextInput = {
  reviewCount: number
  previous?: { headSha: string; verdict: string | null; findings: Finding[] }
  conversation: PrConversation
  suppressions?: Suppression[]
  threads?: PriorThread[]
  changedFiles?: string[]
  botHandle: string
}

/** `left` counts what had no room: conversations still open, and comments people wrote. */
export type PrContext = {
  text: string
  left: { threads: number; comments: number }
}

export type FittedLines = {
  text: string
  hidden: number
}
