import type { ReactNode } from 'react'
import type { Installation } from '@/integrations/studio-api'
import type { StateWords } from '../../../shared/settings-ui'

export type InstallationDecision = {
  approve: (installation: Installation) => void
  /** Turns a waiting one away, or disconnects one that was approved. */
  refuse: (installation: Installation) => void
}

export type DecisionInput = {
  installation: Installation
  isApproved: boolean
}

export type InstallationRowProps = {
  installation: Installation
  status: StateWords
  children?: ReactNode
}

export type ApproveInstallationProps = {
  installation: Installation
  onApprove: InstallationDecision['approve']
}

export type InstallationListProps = {
  installations: Installation[]
  decision: InstallationDecision
}

export type NoInstallationsProps = {
  installUrl: string | undefined
}
