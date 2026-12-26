import type { QueryClient } from '@tanstack/react-query'
import type { ReactNode } from 'react'
import type { RingState, Tone } from '@/components/shared/status'
import type { InstanceHealth } from '@/integrations/studio-api'

/** away: studio itself gives no answer. The rest is what studio says of Whiskers. */
export type Outage = 'away' | Exclude<InstanceHealth['status'], 'ok'>

export type OutageWords = {
  /** Who is silent, as a title or the start of a sentence. */
  who: string
  /** What happens next, or what has to be done. */
  next: string
}

export type ConnectionNote = {
  text: string
  state: RingState
  tone: Tone
  /** What a page that did not load gives as its reason, so either of them is enough. */
  isReason?: boolean
}

export type OutageNoteProps = {
  /** A line across the screen of a phone, where the top bar has no room for words. */
  isStrip?: boolean
}

export type OutageReasonProps = {
  children: ReactNode
}

export type OutageSentenceProps = {
  /** What that means here, after "so": "nobody can say when." */
  so: string
}

export type OutageStore = {
  outage: Outage | null
  setOutage: (outage: Outage | null) => void
}

export type OutageWatchOptions = {
  queryClient: QueryClient
  ask: () => Promise<Outage | null>
  onChange: (outage: Outage | null) => void
  /** Until the next question, by how many were asked in this outage. */
  waitMs?: (asked: number) => number
  chancesMs?: readonly number[]
}

export type OutageWatch = {
  /** Something answered that did not before: worth a question before the next one is due. */
  askNow: () => void
  stop: () => void
}
