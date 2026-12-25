import type { ReactNode } from 'react'
import type { RingState, Tone } from '@/components/shared/status'
import type { Installation } from '@/integrations/studio-api'

export type InstallationDecision = {
  approve: (installation: Installation) => void
  /** Turns a waiting one away, or disconnects one that was approved. */
  refuse: (installation: Installation) => void
}

export type DecisionInput = {
  installation: Installation
  isApproved: boolean
}

export type GithubSyncNow = {
  sync: () => void
  isPending: boolean
}

export type InstallationState = {
  state: RingState
  tone: Tone
  text: string
}

export type InstallationRowProps = {
  installation: Installation
  status: InstallationState
  children?: ReactNode
}

export type InstallationListProps = {
  installations: Installation[]
  decision: InstallationDecision
}

export type GithubActionsProps = {
  /** Where the App is installed, unless the page itself offers that. */
  installUrl: string | undefined
  isLoading: boolean
}

export type NoInstallationsProps = Pick<GithubActionsProps, 'installUrl'>
