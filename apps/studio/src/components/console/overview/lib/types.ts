import type { SearchSchemaInput } from '@tanstack/react-router'
import type { ReactNode, RefObject } from 'react'
import type { AlertFiring } from '@/integrations/alerts-api'
import type { RecentTriageActivity } from '@/integrations/studio-api'
import type { OverviewRange, WhiskersOverview, WhiskersReview } from '@/integrations/whiskers'
import type { CountSource, Unanswered } from '../../shared/console-data'
import type { ConsoleItem } from '../../shared/console-model'
import type { RingSpec } from '../../shared/ring-state'

export type OverviewViewProps = {
  range: OverviewRange
}

export type OverviewSearch = {
  range: OverviewRange
}

export type OverviewSearchInput = {
  range?: string
} & SearchSchemaInput

export type OverviewBoardProps = OverviewViewProps

export type OverviewData = {
  overview: WhiskersOverview | undefined
  isLoading: boolean
  /** It failed and there is no earlier answer to keep showing. */
  isMissing: boolean
  /** Still the last range's or scope's numbers, until the new ones arrive. */
  isBehind: boolean
  retry: () => void
}

export type SignalGaps = Unanswered<CountSource> & {
  /** The worker answered, and the answer was no: this person has no access yet. */
  isRefused: boolean
  /** There are more issues than were read, and some of them may count. */
  isCut: boolean
  staleSince: Date | null
}

export type GapNote = {
  text: string
  isPending: boolean
}

/** From live lists rather than the ranged overview: they are "right now". */
export type OverviewSignals = {
  /** Loudest first, all of it: the hero counts what the inbox counts. */
  attention: ConsoleItem[]
  /** What the count can't see. */
  gaps: SignalGaps
  /** `null` until the rules answer. */
  alertsFiring: number | null
  alertsArmed: number | null
  isLoading: boolean
  /** Asks again for everything on the page that failed. */
  retry: () => void
}

export type OverviewModel = {
  /** Nothing ever arrived: there are steps to take, not numbers to read. */
  isFresh: boolean
  signals: OverviewSignals
  data: OverviewData
  timeline: Timeline
  feed: ActivityFeed
}

export type OverviewHeroProps = {
  signals: OverviewSignals
}

export type OverviewQueueProps = {
  signals: OverviewSignals
}

type OverviewCounts = Omit<WhiskersOverview['series'][number], 'bucket'>
export type TimelineDeploy = NonNullable<WhiskersOverview['deploys']>[number]

export type TimelineBucket = OverviewCounts & {
  at: Date
  deploys: TimelineDeploy[]
  firings: AlertFiring[]
  /** What happened here and still needs someone, loudest first. */
  open: ConsoleItem[]
}

export type TimelineSources = {
  overview: WhiskersOverview | undefined
  /** `null` when studio's list did not answer. */
  firings: AlertFiring[] | null
  attention: ConsoleItem[]
  isMine?: (firing: AlertFiring) => boolean
}

export type Timeline = {
  buckets: TimelineBucket[]
  stepMs: number
  /** `null` when studio's list did not answer. */
  firings: number | null
  /** The list studio sends is full, so there may be more. */
  isFiringsCapped: boolean
}

export type LaneKey = 'errors' | 'deploys' | 'reviews' | 'alerts'

export type TimelineLaneSpec = {
  key: LaneKey
  label: string
  total: string
  facts: string[]
  /** The facts name something that wants a look, so they read in ink. */
  isLoud: boolean
  section: string
}

export type TimelineTick = {
  index: number
  /** `null` where there is no room for one before the axis ends; the guide still stands. */
  label: string | null
}

/** What happened and is over is a dot, bigger for more; what still needs someone is its ring. */
export type TimelineMarkSpec = { kind: 'ring'; ring: RingSpec } | { kind: 'dot'; size: string }

/** The part of a bar that is new or back and still open, and all the rest; 0–100 of the peak. */
export type TimelineBar = {
  fresh: number
  known: number
}

export type OverviewTimelineProps = {
  range: OverviewRange
  data: OverviewData
  timeline: Timeline
  signals: OverviewSignals
}

export type TimelineCursor = {
  active: number | null
  timelineRef: RefObject<HTMLDivElement | null>
  move: (index: number | null) => void
}

export type TimelineLaneProps = {
  lane: TimelineLaneSpec
  timeline: Timeline
  ticks: TimelineTick[]
  cursor: TimelineCursor
}

export type TimelineLaneLabelProps = {
  lane: TimelineLaneSpec
}

export type LaneFrameProps = {
  isTall: boolean
  label: ReactNode
  children?: ReactNode
}

export type TimelineAxisProps = {
  timeline: Timeline
  ticks: TimelineTick[]
  cursor: TimelineCursor
}

export type TimelineGuidesProps = {
  length: number
  ticks: TimelineTick[]
  active: number | null
  className?: string
}

export type TimelineKeyProps = {
  peak: number
  hasFresh: boolean
}

export type TimelineMarkProps = {
  lane: LaneKey
  bucket: TimelineBucket
  peak: number
}

export type TimelineTooltipProps = {
  bucket: TimelineBucket
  stepMs: number
  /** 0–1 across the columns. */
  position: number
}

export type TooltipRowProps = {
  mark?: ReactNode
  children: ReactNode
}

export type TooltipItemsProps = {
  /** Named one per row up to `TOOLTIP_ROWS`; the rest is a count. */
  items: { id: string; text: ReactNode; mark: ReactNode }[]
}

export type FeedLink = { kind: 'issue'; issueId: string } | { kind: 'review'; reviewId: string }

export type FeedEntry = {
  id: string
  at: Date
  /** `null` is Whiskers itself: its ring leads instead of a face. */
  person: { name: string; image: string | null } | null
  verb: string
  /** Evidence after the verb: a pull request, a release. */
  reference: string | null
  subject: string
  ring: RingSpec | null
  link: FeedLink | null
}

export type FeedSources = {
  activity: RecentTriageActivity[]
  reviews: WhiskersReview[]
  /** Issue titles by id: they live in whiskers, the decisions in studio. */
  titles: Map<string, string>
}

export type ActivityFeed = {
  entries: FeedEntry[]
  isLoading: boolean
  /** The halves of the feed that did not load. */
  missing: string[]
  retry: () => void
}

export type OverviewActivityProps = {
  feed: ActivityFeed
  /** The page already says the worker is not answering. */
  isWorkerSilent: boolean
}

export type FeedEntryProps = {
  entry: FeedEntry
  isFresh: boolean
}
