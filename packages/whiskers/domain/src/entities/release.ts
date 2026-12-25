import { createSelectSchema } from 'drizzle-zod'
import type { z } from 'zod'
import { releaseCommitTable, releaseTable } from '../db'

export const ReleaseSchema = createSelectSchema(releaseTable)
export type Release = z.infer<typeof ReleaseSchema>

export const ReleaseCommitSchema = createSelectSchema(releaseCommitTable)
export type ReleaseCommit = z.infer<typeof ReleaseCommitSchema>
