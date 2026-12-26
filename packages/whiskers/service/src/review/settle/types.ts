import type { Finding } from '@code-whiskers/whiskers-domain'
import type { LoopHistory } from '../../queries'
import type { PriorThread, Suppressed } from '../types'

/** What a dismissal is matched with. */
export type FindingName = Pick<Finding, 'file' | 'title' | 'fingerprint'>

export type NamedFinding = {
  key: string
  file: string
  title: string
}

/** `itemRef` is `file:title`, as the console keeps the dismissal: the title may be an older one. */
export type NamedDismissal = { key: string; itemRef: string; note: string | null }

/**
 * What a round made of a finding, on its conversations `upTo` the last it was on then, but for the
 * one it is open on again. Both go by the number of the comment.
 */
export type Fate = {
  outcome: 'fixed' | 'withdrawn'
  upTo: number
  openOn?: number
}

/** `fate`, unless a thread's finding is open there; `isLeft`: it is on a later thread by now. */
export type Whereabouts = { fate: Fate | undefined; isLeft: boolean }

/** `threads` is null when GitHub did not list them; `rows` are the last review's findings. */
export type StandingInput = {
  threads: PriorThread[] | null
  rows: Finding[]
  history: LoopHistory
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
