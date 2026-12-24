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
  isShared: z.boolean().default(false),
  installationId: z.number().nullable().default(null),
  /** Whose members open it once it is shared. */
  organization: z.string().nullable().default(null),
  isMine: z.boolean().default(true),
  ownerName: z.string().nullable().default(null),
  createdAt: z.coerce.date(),
})

export const savedQueryListSchema = z.array(savedQuerySchema)
