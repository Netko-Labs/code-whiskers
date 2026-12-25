import type { ReactNode } from 'react'
import type { WhiskersMergeBrief, WhiskersNote, WhiskersReview } from '@/integrations/whiskers'
import type { FindingStatus } from '../../../shared/ring-state'
import type { RerunState, ReviewSteps } from '../../shared/next-steps'
import type { ReviewedFinding, RoundLine } from '../../shared/review-model'
import type { FindingToggle, ReviewThread, ReviewThreadProps } from '../../shared/review-thread'

export type { ReviewThreadProps }

export type ReviewPageProps = {
  reviewId: string
}

export type ReviewUnavailableProps = {
  status: 'loading' | 'missing' | 'failed'
  onRetry: () => void
}

export type ReviewViewProps = {
  thread: ReviewThread
  /** The last refresh did not go through. */
  isOutOfDate: boolean
  onRetry: () => void
}

export type ReviewHeaderProps = ReviewThreadProps & {
  isPaused: boolean
}

export type ReviewActionsProps = ReviewThreadProps & {
  steps: ReviewSteps
  rerun: RerunState
}

export type OlderReviewNotice = {
  reading: string
  /** Ends the sentence when nobody read it to the end. */
  unread: string
  newest: string
  newestSha: string | null
}

export type FindingsPartProps = {
  thread: ReviewThread
  onToggle: FindingToggle
}

export type FileFindingsProps = {
  file: string
  entries: ReviewedFinding[]
  thread: ReviewThread
  onToggle: FindingToggle
}

export type SettledGroup = {
  status: Exclude<FindingStatus, 'open'>
  label: string
  hint: string
  entries: ReviewedFinding[]
}

export type SettledListProps = FindingsPartProps & {
  label: string
  entries: ReviewedFinding[]
  className?: string
  /** Rows of another kind, after the findings. */
  children?: ReactNode
}

export type SettledGroupProps = {
  group: SettledGroup
  thread: ReviewThread
  onToggle: FindingToggle
}

export type BriefLineProps = {
  label: string
  children: ReactNode
}

export type RoundRowProps = {
  line: RoundLine
  /** The findings on screen are of this one. */
  isSelected: boolean
  /** The pull request stands where this one left it; the rest is history. */
  isStanding: boolean
}

export type ReviewRailProps = ReviewThreadProps & {
  /** The left column has already named the files nobody read. */
  isUnreadTold: boolean
  /** The merge brief stands there: what changes, and what the reviewer went without. */
  isBriefShown: boolean
}

export type ChangeLinesProps = {
  lines: string[]
}

export type NoteListProps = {
  notes: WhiskersNote[]
}

export type ReviewProps = {
  review: WhiskersReview
}

export type ReviewNotesProps = ReviewProps & {
  /** The merge brief has named the notes that did not fit. */
  isSkippedTold: boolean
}

export type StandingOut = {
  /** Findings that held the merge and were settled without a look at the code. */
  unfixed: ReviewedFinding[]
  /** More of them, which only the brief has: an older worker keeps no answers with its reviews. */
  waived: WhiskersMergeBrief['waived']
  hotspots: WhiskersMergeBrief['hotspots']
  remarks: string[]
  skippedNotes: WhiskersNote[]
}

export type BriefPlacesProps = ReviewThreadProps & Pick<StandingOut, 'hotspots'>

export type BriefUnfixedProps = FindingsPartProps & {
  entries: ReviewedFinding[]
} & Pick<StandingOut, 'waived'>

export type WaivedRowProps = {
  item: StandingOut['waived'][number]
}

export type BriefUncheckedProps = {
  remarks: string[]
  notes: WhiskersNote[]
}
