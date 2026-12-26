import type { AlertRule } from '@/integrations/alerts-api'
import type { Integration, Organization } from '@/integrations/studio-api'
import type { ConsoleScope } from '../../../shared/console-scope'

export type DestinationEntry = {
  destination: Integration
  /** Rules that tell it today, muted ones included. Undefined when the rules did not load. */
  rules: AlertRule[] | undefined
}

export type DestinationsModel = {
  scope: ConsoleScope
  isForeign: boolean
  isOwnerReadFailed: boolean
  /** Those that hear of the scope, the failing ones first. */
  entries: DestinationEntry[]
  /** Every destination: what a rule is left with goes by all of them. */
  all: Integration[]
  installations: Organization[]
  isOwnerShown: boolean
  isLoading: boolean
  /** What is missing to say which there are; null when nothing is. */
  failed: 'Destinations' | 'Projects' | null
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
  onDelete: () => void
}

export type DestinationMenuProps = {
  name: string
  isTesting: boolean
  onTest: () => void
  onEdit: () => void
  onDelete: () => void
}

export type DeleteDestinationDialogProps = {
  destination: Integration
  /** Undefined when the rules did not load. */
  aftermath: Aftermath | undefined
  isOpen: boolean
  onOpenChange: (isOpen: boolean) => void
  onDelete: () => void
}

export type AftermathGroupProps = {
  label: string
  names: string[]
  isWarning?: boolean
}
