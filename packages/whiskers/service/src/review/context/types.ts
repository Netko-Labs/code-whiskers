import type { Finding } from '@code-whiskers/whiskers-domain'
import type { PrConversation } from '../github'
import type { PriorThread, Suppression } from '../types'

/** `isReread`: the lines shown are not new, so whatever is wrong with them is to be raised. */
export type PrContextInput = {
  reviewCount: number
  previous?: { headSha: string; verdict: string | null; findings: Finding[] }
  conversation: PrConversation
  suppressions?: Suppression[]
  threads?: PriorThread[]
  changedFiles?: string[]
  isReread?: boolean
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
