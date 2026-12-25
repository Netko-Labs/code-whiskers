import type { ReactNode } from 'react'
import type { AlertRule } from '@/integrations/alerts-api'
import type { InstanceReviewer, Integration, Organization } from '@/integrations/studio-api'
import type { WhiskersInstance, WhiskersProject, WhiskersReview } from '@/integrations/whiskers'
import type { ConsolePath } from '../../console-model'
import type { StepProgress } from '../../ring-state'

type ReviewCounts = Pick<WhiskersInstance['activity'], 'completedReviews' | 'inFlight'>

export type SetupProject = Pick<
  WhiskersProject,
  'id' | 'name' | 'lastEventAt' | 'lastLogAt' | 'lastSpanAt'
>

/** What each source holds; `undefined` until it answers, which is not the same as nothing. */
export type SetupSources = {
  organizations?: Pick<Organization, 'login'>[]
  repositories?: number
  reviewer?: Pick<InstanceReviewer, 'problems' | 'github'>
  reviews?: ReviewCounts
  /** The newest review, while it is one that failed. */
  failedReview?: Pick<WhiskersReview, 'id' | 'summary'>
  projects?: SetupProject[]
  destinations?: Pick<Integration, 'name' | 'lastDeliveredAt'>[]
  rules?: Pick<AlertRule, 'state' | 'destinationCount'>[]
  installUrl?: string
}

/** Where a step gets done. */
type SetupTarget =
  | { kind: 'path'; path: ConsolePath; hash?: string }
  | { kind: 'project'; projectId: string }
  | { kind: 'review'; reviewId: string }
  | { kind: 'external'; href: string }

export type SetupRemedy = {
  /** The button's words, the same ones the page it opens uses. */
  action: string
  link: SetupTarget
}

export type SetupHurdle = SetupRemedy & {
  /** What to do now, which is more than the step's name once something stands in the way. */
  how: string
}

/** `isKnown`: its source answered; an unknown step is neither done nor to do. */
export type SetupStep = StepProgress & SetupHurdle & { step: string }

export type SetupChipProps = {
  className?: string
}

export type SetupLinkProps = {
  link: SetupTarget
  className?: string
  arrowClassName?: string
  children: ReactNode
}

export type SetupStepLinkProps = {
  step: SetupStep
  /** Under its name, what to do now. */
  hasDetail?: boolean
}

export type SetupDismissal = {
  isDismissed: boolean
  dismiss: () => void
}

export type SetupProgressProps = SetupChipProps & Pick<SetupDismissal, 'dismiss'>

export type SetupProgress = {
  done: number
  total: number
  /** The next few that are known to be open. */
  next: SetupStep[]
  isKnown: boolean
}
