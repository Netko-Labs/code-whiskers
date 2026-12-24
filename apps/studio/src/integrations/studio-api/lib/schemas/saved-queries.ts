import { z } from 'zod'

export const SAVED_QUERY_SECTIONS = ['live-logs', 'traces', 'issues'] as const

export const savedQuerySchema = z.object({
  id: z.string(),
  name: z.string(),
  section: z.enum(SAVED_QUERY_SECTIONS),
  tab: z.number(),
  query: z.string().nullable(),
  service: z.string().nullable(),
  params: z.record(z.string(), z.unknown()).default({}),
  createdAt: z.coerce.date(),
})

export const savedQueryListSchema = z.array(savedQuerySchema)
