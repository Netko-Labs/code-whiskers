import type { Finding } from '@code-whiskers/whiskers-domain'
import type { PriorThread, Suppressed } from '../types'

/** What a dismissal is matched with. */
export type FindingName = Pick<Finding, 'file' | 'title' | 'fingerprint'>

export type NamedFinding = {
  key: string
  file: string
  title: string
}

/** `threads` is null when GitHub did not list them; `rows` are the last review's findings. */
export type StandingInput = {
  threads: PriorThread[] | null
  rows: Finding[]
  history: FindingName[]
  suppressed: Suppressed[]
}

/**
 * The pull request's threads, the console's dismissals marked, which rows nobody answered, and
 * which of the others the console dismissed.
 */
export type Standing = {
  threads: PriorThread[]
  isOpen: (row: Finding) => boolean
  isDismissed: (row: FindingName) => boolean
}
