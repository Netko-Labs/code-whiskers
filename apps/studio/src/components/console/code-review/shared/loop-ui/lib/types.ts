import type { Tone } from '@/components/shared/status'
import type { LoopFacts } from '../../review-model'

export type LoopGaugeProps = {
  facts: LoopFacts
  size?: number
  isMeasureOnly?: boolean
}

export type LoopSentenceProps = {
  facts: LoopFacts
  isPaused: boolean
}

export type GaugeSpec = {
  value: number
  tone: Tone
  label: string
  isClosed: boolean
  /** Settled of raised; null while nothing ever held the merge. */
  figure: string | null
}
