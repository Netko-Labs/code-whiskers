import type { RefObject } from 'react'
import type { WhiskersLog, WindowSpec } from '@/integrations/whiskers'
import type { LogsExplorerState } from '../../lib'

/**
 * What the reader has on screen. The newest lines flow in at the top until the reader scrolls away,
 * opens a line, asks for older ones or pauses: from then on the lines are held, and later ones wait
 * to be let in.
 */
export type TailState = {
  filterKey: string
  window: WindowSpec
  /** The window these lines were first read for; pausing pins `window` and leaves this one. */
  readWindow: WindowSpec
  /** Anything above it arrived under the reader's eyes. Null until this filter's own lines land. */
  seenId: number | null
  held: WhiskersLog[] | null
  /** The last held line, once older ones were asked for. */
  before: number | undefined
  /** The top has not left sight since, so seeing it does not mean the reader came back to it. */
  isAskedAtTop: boolean
  openIds: ReadonlySet<number>
}

export type TailInput = {
  filterKey: string
  window: WindowSpec
  /** The newest lines read; those of the previous filter while the next one is loading. */
  lines: WhiskersLog[] | undefined
  isSettled: boolean
  isAway: boolean
}

export type LogTail = {
  topRef: RefObject<HTMLDivElement | null>
  lines: WhiskersLog[]
  /** Lines that arrived since the ones on screen were held. */
  waiting: number
  seenId: number
  openIds: ReadonlySet<number>
  isPending: boolean
  isError: boolean
  /** The lines on screen are real, but the last read for newer ones failed. */
  isBehind: boolean
  /** The lines of the previous filter, until the next ones are here. */
  isStale: boolean
  isFollowing: boolean
  /** The top of the list has scrolled out of sight. */
  isAway: boolean
  older: OlderLines
  toggle: (id: number) => void
  showNewest: () => void
  retry: () => void
}

export type OlderLines = {
  hasMore: boolean
  isLoading: boolean
  isError: boolean
  load: () => void
}

export type DayBand = {
  key: string
  /** Absent while every line is from today. */
  label: string | undefined
  lines: WhiskersLog[]
}

export type LogsStreamProps = {
  explorer: LogsExplorerState
  toolbarFoot: HTMLElement | null
}

export type LogRowProps = {
  line: WhiskersLog
  isFresh: boolean
  isOpen: boolean
  onToggle: (id: number) => void
  explorer: LogsExplorerState
}

export type LogRowDetailProps = Pick<LogRowProps, 'line' | 'explorer'>

export type NewLinesPillProps = {
  count: number
  isAway: boolean
  /** Hangs from the sticky toolbar, whose height nobody can know: it wraps, and holds the chips. */
  toolbarFoot: HTMLElement | null
  onShow: () => void
}

export type LogsStreamFooterProps = {
  shown: number
  older: OlderLines
  explorer: LogsExplorerState
}
