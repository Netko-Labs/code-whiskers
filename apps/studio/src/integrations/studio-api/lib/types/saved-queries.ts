import type { z } from 'zod'
import type { SAVED_QUERY_SECTIONS, savedQuerySchema } from '../schemas'

export type SavedQuery = z.infer<typeof savedQuerySchema>
export type SavedQueryInput = {
  name: string
  section: (typeof SAVED_QUERY_SECTIONS)[number]
  tab: number
  query: string | null
  service: string | null
  params?: Record<string, unknown>
}
