import type { LoopStanding } from '../../../shared/ring-state'
import type { SettledGroup } from './types'

export const MISSING_REVIEW =
  'Whiskers has no review with this id. It may belong to a repository that is no longer connected.'

/** In the place of the findings while no push was read to its end. */
export const NOTHING_READ: Partial<Record<LoopStanding, string>> = {
  queued: 'The first review is on its way. What it finds shows up here.',
  reading: 'The first review is on its way. What it finds shows up here.',
  merged: 'No push of it was read before it merged.',
  closed: 'No push of it was read before it closed.',
}

export const NOTHING_KNOWN = 'No push was read to the end, so nobody knows yet what is in it.'

/** An older push that was passed over, opened after a later one was read. */
export const NOTHING_READ_BY_THEN = 'No push had been read to the end by then.'

/** Not that none was raised: older workers kept nothing of one that was answered on GitHub. */
export const NOTHING_OPEN = 'No finding is open.'

export const NOTHING_OPEN_IN_PART = 'No finding is open in what Whiskers read.'

/** A docs-only push keeps the verdict of the one before it. */
export const DOCS_NOT_READ = 'The last push only changed docs, so nobody read it.'

/** The folds under what is open, in this order. */
export const SETTLED: Omit<SettledGroup, 'entries'>[] = [
  { status: 'fixed', label: 'Fixed', hint: 'A later push settled them.' },
  {
    status: 'answered',
    label: 'Answered',
    hint: 'Dismissed or answered by a person, or withdrawn after a second look at the code.',
  },
  {
    status: 'outdated',
    label: 'Not raised again',
    hint: 'No later review raised these again, but none read the whole change, so they may still stand.',
  },
]

export const WHO_MERGES = {
  agents: 'A person, or an agent: agents may merge in this repository.',
  people: 'A person: agents may not merge in this repository.',
}

/** Enough to know what a review went by; the rest is one press away. */
export const NOTES_SHOWN = 4

/** A big change is told in a sentence per part of it. */
export const WORDS_SHOWN = 4

export const ROUNDS_SHOWN = 8

/** Memory finds a note by its words; the first few of them tell it from any other. */
export const NOTE_QUERY_WORDS = 8
