import type { SetupRemedy } from '../../../../shared/setup-checklist'
import type { ReviewThread } from '../../review-thread'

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

export type NextStepsProps = {
  thread: ReviewThread
  steps: Pick<ReviewSteps, 'rerun' | 'isResumeOffered' | 'remedy'>
  rerun: RerunState
}
