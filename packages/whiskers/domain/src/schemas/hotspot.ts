import { z } from 'zod'
import { QueryTextSchema, RepositorySlugSchema } from './project'

/** One row of `/v1/hotspots`: a directory as it is named there, `.` for the root. */
export const HotspotPlaceSchema = z.object({
  repository: RepositorySlugSchema,
  directory: QueryTextSchema.trim().min(1).max(500),
})
export type HotspotPlace = z.infer<typeof HotspotPlaceSchema>
