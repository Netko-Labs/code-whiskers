import type { ReactNode } from 'react'
import type { RingState, Tone } from '@/components/shared/status'
import type {
  Installation,
  InstanceHealth,
  InstanceReviewer,
  ReviewerCredentialName,
} from '@/integrations/studio-api'

type ProblemAction =
  | { kind: 'recheck' }
  | { kind: 'key'; name: ReviewerCredentialName }
  | { kind: 'installations' }

export type ProblemArea = 'worker' | 'github' | 'reviewer' | 'accounts'

export type Problem = {
  id: string
  area: ProblemArea
  state: RingState
  tone: Tone
  title: string
  /** What stops because of it and what mends it; `backticks` mark names of variables. */
  detail: string
  action: ProblemAction | null
}

export type ProblemSources = {
  health: InstanceHealth | undefined
  reviewer: InstanceReviewer | undefined
  /** The worker was asked what it reviews with, and said nothing. */
  isReviewerSilent: boolean
  waiting: Installation[]
}

export type InstanceProblems = {
  problems: Problem[]
  /** Everything a problem is told from has answered, or failed to. */
  isKnown: boolean
  isChecking: boolean
  recheck: () => void
}

export type InstanceProblemsProps = {
  about?: ProblemArea
  /** Stands in for `children` until it is known what is wrong. */
  skeleton: ReactNode
  children: ReactNode
}

export type ProblemRowProps = {
  problem: Problem
  isChecking: boolean
  onRecheck: () => void
}

export type ProblemButtonProps = Omit<ProblemRowProps, 'problem'> & {
  action: ProblemAction
  /** What is wrong: several rows can have a button of the same name. */
  describedBy: string
}
