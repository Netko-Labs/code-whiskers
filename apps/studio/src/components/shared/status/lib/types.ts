import type { ReactNode } from 'react'

/** Brand severity names; `neutral` is the absence of a signal, not a fifth color. */
export type Tone = 'error' | 'warning' | 'resolved' | 'info' | 'neutral'

export type SeverityDotProps = {
  tone: Tone
  size?: 'sm' | 'md'
  isPulsing?: boolean
  /** Without a label the dot is decorative and hidden from assistive tech. */
  label?: string
  className?: string
}

/**
 * open: waiting on someone · progress: part done · closed: finished and good · broken: came back,
 * failed or firing · dashed: put away · running: in flight.
 */
export type RingState = 'open' | 'progress' | 'closed' | 'broken' | 'dashed' | 'running'

export type RingSize = 'sm' | 'md' | 'lg'

export type RingArc = {
  /** `null` draws the track alone. */
  dash: string | null
  turn: number
  cap: 'round' | 'butt'
  hasTrack: boolean
  isTurning: boolean
}

export type StateRingProps = {
  state: RingState
  tone?: Tone
  /** 0–1, read by `progress` only. */
  value?: number
  /** A filled centre: nobody has dealt with it yet. */
  isNew?: boolean
  size?: RingSize
  /** Without a label the ring is decorative; the words beside it must say the state. */
  label?: string
  className?: string
}

export type EnsoGaugeProps = {
  value: number
  tone?: Tone
  size?: number
  label: string
  children?: ReactNode
  className?: string
}

export type StatusBadgeProps = {
  tone: Tone
  /** Work states draw their ring; a plain setting ("Set", "Missing") keeps the dot. */
  ring?: RingState
  /** A state still in progress, e.g. a connection opening; the dot pulses. */
  isPulsing?: boolean
  children: ReactNode
  className?: string
}

export type LiveDotProps = {
  isLive?: boolean
  label?: string
  className?: string
}
