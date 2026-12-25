import type { ReactNode } from 'react'
import type { WhiskersMergeBrief, WhiskersNote, WhiskersReview } from '@/integrations/whiskers'
import type { FindingStatus } from '../../../shared/ring-state'
import type { SetupRemedy } from '../../../shared/setup-checklist'
import type { ReviewedFinding, RoundLine, UnreadFile } from '../../shared/review-model'
import type { FindingToggle, ReviewThread } from '../../shared/review-thread'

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

export type ReviewThreadProps = {
  thread: ReviewThread
}

export type ReviewHeaderProps = ReviewThreadProps & {
  isPaused: boolean
}

/** What the person at the page can do now. */
export type ReviewSteps = {
  /** Asks the worker to read it (again). Null when it reads already, or would refuse. */
  rerun: { label: string; isPrimary: boolean } | null
  github: { label: string; isPrimary: boolean }
  /** Reviews are off here; turning them on comes before anything else. */
  isResumeOffered: boolean
  /** Where the key, the model or the App it failed over is set. */
  remedy: SetupRemedy | null
}

export type RerunNote = {
  /** The review that stood when the answer came: with the next one on screen it is old news. */
  about: string
  text: string
  isRefused: boolean
}

export type RerunState = {
  ask: () => void
  isAsking: boolean
  note: RerunNote | null
}

export type ReviewActionsProps = {
  thread: ReviewThread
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

export type UnreadGroup = {
  title: string
  description: string
  files: UnreadFile[]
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
  /** Findings that held the merge and went away without a fix. */
  unfixed: ReviewedFinding[]
  hotspots: WhiskersMergeBrief['hotspots']
  remarks: string[]
  skippedNotes: WhiskersNote[]
}

export type BriefPlacesProps = ReviewThreadProps & Pick<StandingOut, 'hotspots'>

export type BriefUnfixedProps = FindingsPartProps & {
  entries: ReviewedFinding[]
}

export type BriefUncheckedProps = {
  remarks: string[]
  notes: WhiskersNote[]
}
