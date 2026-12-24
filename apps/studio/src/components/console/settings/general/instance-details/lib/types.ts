import type { RingState, Tone } from '@/components/shared/status'
import type { InstanceHealth } from '@/integrations/studio-api'

export type InstanceNameForm = {
  name: string
  error: string | null
  isDirty: boolean
  isPending: boolean
  setName: (name: string) => void
  reset: () => void
  save: () => void
}

export type WorkerState = {
  state: RingState
  tone: Tone
  text: string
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
  worker: WorkerState | undefined
  checkedAt: Date | undefined
  versions: Versions
  isLoading: boolean
}

export type WorkerAnswer = Pick<InstanceHealth, 'status' | 'latencyMs'>

export type InstanceVersionsProps = Pick<InstanceDetails, 'versions' | 'environment' | 'isLoading'>
