import { z } from 'zod'

// `triage` is what people decide: decisions, assignees and comments. `repositories` is which there
// are and in which accounts, whether each one is reviewed, and how.
const REALTIME_TOPICS = [
  'reviews',
  'issues',
  'logs',
  'traces',
  'alerts',
  'memory',
  'triage',
  'repositories',
] as const

const RealtimeTopicSchema = z.enum(REALTIME_TOPICS)
export type RealtimeTopic = z.infer<typeof RealtimeTopicSchema>

/** Whiskers → studio: what changed. A hint to refetch, never the data itself. */
export const RealtimeEventsSchema = z.object({
  topics: z.array(RealtimeTopicSchema).min(1).max(REALTIME_TOPICS.length),
})

export type RealtimeServerMessage =
  | { type: 'ready' }
  | { type: 'invalidate'; topics: RealtimeTopic[] }
  | { type: 'ping' }

export const RealtimeClientMessageSchema = z.object({ type: z.literal('pong') })
