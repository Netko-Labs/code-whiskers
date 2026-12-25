import { z } from 'zod'

const topicSchema = z.enum([
  'reviews',
  'issues',
  'logs',
  'traces',
  'alerts',
  'memory',
  'triage',
  'repositories',
])
const isKnownTopic = (topic: string) => topicSchema.safeParse(topic).success

export const realtimeMessageSchema = z.discriminatedUnion('type', [
  z.object({ type: z.literal('ready') }),
  z.object({ type: z.literal('ping') }),
  z.object({
    type: z.literal('invalidate'),
    // One message carries what changed in the same second: a topic newer than this tab is passed
    // over, or it would take the ones the tab knows down with it.
    topics: z.preprocess(
      (topics) => (Array.isArray(topics) ? topics.filter(isKnownTopic) : topics),
      z.array(topicSchema),
    ),
  }),
])
