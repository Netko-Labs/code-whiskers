import type { WhiskersHotspotPullRequest } from '@/integrations/whiskers'
import type { FindingSeverity } from '../../shared/review-model'
import type { CodebaseMapSearch } from './types'

/** Every key of the address: one that is not named would come back as it was typed. */
export const UNSET_SEARCH = {
  blocking: undefined,
  q: undefined,
} satisfies Record<keyof CodebaseMapSearch, undefined>

/** Pixels. Critical and high share a color, so the worse one is also the taller. */
export const TICK_HEIGHT: Record<FindingSeverity, number> = {
  critical: 16,
  high: 11,
  medium: 8,
  low: 5,
}
export const TICKS_HEIGHT = 16
export const TICK_WIDTH = 2
/** From one tick to the next while there is room; the busiest directory never outgrows its column. */
export const TICK_PITCH = 6

/** The place and its ticks side by side, or under each other where the list is narrow. */
export const PLACE_AND_TICKS =
  'grid min-w-0 flex-1 grid-cols-[minmax(0,2fr)_minmax(0,3fr)] gap-x-6 gap-y-1.5 @max-2xl/list:grid-cols-1'

/** Column widths, shared by the labels, the rows and their placeholders. */
export const COLUMN = {
  total: 'w-10 text-right',
  pulls: 'w-24 text-right @max-4xl/list:hidden',
  last: 'w-12 text-right @max-2xl/list:hidden',
} as const

export const PULL_STATE_WORDS: Record<NonNullable<WhiskersHotspotPullRequest['state']>, string> = {
  open: 'Open',
  merged: 'Merged',
  closed: 'Closed',
}

/** Pull requests of one directory shown before the rest is asked for. */
export const PULLS_SHOWN = 5

export const SKELETON_ROWS = [
  ['w-40', 'w-4/5'],
  ['w-28', 'w-3/5'],
  ['w-48', 'w-1/2'],
  ['w-32', 'w-1/3'],
  ['w-24', 'w-1/4'],
  ['w-36', 'w-1/6'],
] as const
