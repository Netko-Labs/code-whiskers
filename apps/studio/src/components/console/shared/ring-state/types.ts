import type { RingState, Tone } from '@/components/shared/status'

/** Everything `StateRing` needs; `label` is the state in words, for the reader who can't see it. */
export type RingSpec = {
  state: RingState
  tone: Tone
  label: string
  value?: number
  isNew?: boolean
}
