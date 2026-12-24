import type { AlertRule } from '@/integrations/alerts-api'
import type { Integration, Organization } from '@/integrations/studio-api'

export type DestinationEntry = {
  destination: Integration
  /** Rules that tell it today, muted ones included. Undefined when the rules did not load. */
  rules: AlertRule[] | undefined
}

export type DestinationsModel = {
  entries: DestinationEntry[]
  installations: Organization[]
  isLoading: boolean
  isError: boolean
  retry: () => void
}

/** The rules that lose a destination, by name: the ones left with nobody to tell, and the rest. */
export type Aftermath = {
  silenced: string[]
  others: string[]
}

export type DestinationRowProps = {
  entry: DestinationEntry
  aftermath: Aftermath | undefined
  isTesting: boolean
  isOwnerShown: boolean
  onTest: () => void
  onEdit: () => void
  onRemove: () => void
}

export type DestinationMenuProps = {
  name: string
  isTesting: boolean
  onTest: () => void
  onEdit: () => void
  onRemove: () => void
}

export type RemoveDestinationDialogProps = {
  destination: Integration
  /** Undefined when the rules did not load. */
  aftermath: Aftermath | undefined
  isOpen: boolean
  onOpenChange: (isOpen: boolean) => void
  onRemove: () => void
}

export type AftermathGroupProps = {
  label: string
  names: string[]
  isWarning?: boolean
}
