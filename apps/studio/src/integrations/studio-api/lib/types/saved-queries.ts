import type { z } from 'zod'
import type { SAVED_QUERY_SECTIONS, savedQuerySchema } from '../schemas'

export type SavedQuery = z.infer<typeof savedQuerySchema>
export type SavedQuerySection = (typeof SAVED_QUERY_SECTIONS)[number]

export type SavedQueryPatch = {
  name?: string
  params?: Record<string, unknown>
  isShared?: boolean
  installationId?: number | null
}

export type SavedQueryInput = Omit<SavedQueryPatch, 'name'> & {
  name: string
  section: SavedQuerySection
}
