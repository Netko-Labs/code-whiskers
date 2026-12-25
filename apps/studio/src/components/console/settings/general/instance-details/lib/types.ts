import type { InstanceHealth } from '@/integrations/studio-api'
import type { StateWords } from '../../../../shared/settings-ui'

export type InstanceNameForm = {
  name: string
  error: string | null
  isDirty: boolean
  isPending: boolean
  setName: (name: string) => void
  reset: () => void
  save: () => void
}

export type Versions = {
  studio: string | null
  whiskers: string | null
  /** Both are known and they are not the same. */
  isSplit: boolean
}

export type InstanceDetails = {
  baseUrl: string | undefined
  environment: string | undefined
  /** Undefined while the worker is being asked. */
  worker: StateWords | undefined
  checkedAt: Date | undefined
  versions: Versions
  isLoading: boolean
}

export type WorkerAnswer = Pick<InstanceHealth, 'status' | 'latencyMs'>

export type InstanceVersionsProps = Pick<InstanceDetails, 'versions' | 'environment' | 'isLoading'>
