import type { Integration } from '@/integrations/studio-api'

export type DestinationEntryProps = {
  destination: Integration
  isTesting: boolean
  onTest: () => void
  /** Two organizations can both have an #ops. */
  isOwnerShown?: boolean
  /** The box that picks it, where it is a choice: its name then belongs to that box. */
  htmlFor?: string
}
