import type { Integration } from '@/integrations/studio-api'

export type DestinationLineProps = {
  destination: Integration
  /** Two organizations can both have an #ops. */
  isOwnerShown?: boolean
}
