import { z } from 'zod'
import { whiskersFindingSchema, whiskersLoopVerdictSchema, whiskersNoteSchema } from './reviews'

const briefItemSchema = whiskersFindingSchema.pick({
  fingerprint: true,
  severity: true,
  title: true,
  file: true,
  line: true,
  doneWhen: true,
  threadUrl: true,
})

/** `GET /v1/reviews/pr/:owner/:repo/:number/brief`: what to look at before merging. */
export const whiskersMergeBriefSchema = z.object({
  head: z.string(),
  round: z.number(),
  verdict: whiskersLoopVerdictSchema,
  isReplaced: z.boolean().default(false),
  humanReason: z.enum(['round_limit', 'stalled', 'unread']).nullish().catch(null),
  open: z.array(briefItemSchema).default([]),
  waived: z.array(briefItemSchema).default([]),
  suggestions: z.array(briefItemSchema).default([]),
  unread: z.array(z.string()).default([]),
  hotspots: z.array(z.object({ file: z.string(), findings: z.number() })).default([]),
  memorySkipped: z.array(whiskersNoteSchema).default([]),
  remarks: z.array(z.string()).default([]),
})
