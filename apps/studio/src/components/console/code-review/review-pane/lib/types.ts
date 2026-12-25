import type { ReviewThread, ReviewThreadState } from '../../shared/review-thread'

export type ReviewPaneProps = {
  /** Any review of the pull request; the pane is about where it stands now. */
  reviewId: string
}

export type PaneUnavailableProps = {
  status: ReviewThreadState['status']
  onRetry: () => void
}

export type PaneFindingsProps = {
  thread: ReviewThread
}
