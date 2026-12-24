import type { Integration, IntegrationKind, Organization } from '@/integrations/studio-api'
import type { DestinationTarget } from '../../destination-actions'

/** Closing keeps the destination, so the dialog does not change its words on the way out. */
export type DestinationDialogState = {
  isOpen: boolean
  destination: Integration | null
}

export type SavedDestination = DestinationTarget & {
  /** A new address or format has to prove itself; a new name does not. */
  isUnproven: boolean
}

export type DestinationFormProps = {
  destination: Integration | null
  installations: Organization[]
  onSaved: (saved: SavedDestination) => void
}

export type DestinationDialogProps = Omit<DestinationFormProps, 'destination'> & {
  state: DestinationDialogState
  onOpenChange: (isOpen: boolean) => void
}

export type DestinationKindOption = {
  value: IntegrationKind
  label: string
  placeholder: string
  hint: string
}

export type DestinationFields = {
  name: string
  url: string
  /** Null follows what the address says. */
  kind: IntegrationKind | null
  installationId: string
}

export type DestinationProblems = {
  name?: string
  url?: string
}

export type DestinationFormModel = {
  fields: DestinationFields
  kind: IntegrationKind
  isUnproven: boolean
  /** Shown once a save was tried, then kept up to date while typing. */
  problems: DestinationProblems
  /** What went wrong that no field can fix. */
  failure: string | null
  isPending: boolean
  set: (change: Partial<DestinationFields>) => void
  submit: () => void
}
