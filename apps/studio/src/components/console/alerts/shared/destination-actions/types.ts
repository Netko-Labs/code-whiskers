import type { Integration } from '@/integrations/studio-api'

export type DestinationTarget = Pick<Integration, 'id' | 'name'>

export type DestinationActions = {
  testingId: string | null
  test: (destination: DestinationTarget) => void
  remove: (destination: DestinationTarget) => void
}
