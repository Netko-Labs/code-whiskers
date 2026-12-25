import { createInsertSchema, createSelectSchema } from 'drizzle-zod'
import type { z } from 'zod'
import { findingTable, pullRequestTable, reviewTable } from '../db'
import { ReadChangeSchema } from '../lib'

export const PullRequestSchema = createSelectSchema(pullRequestTable)
export type PullRequest = z.infer<typeof PullRequestSchema>

export const ReviewSchema = createSelectSchema(reviewTable, {
  readChange: ReadChangeSchema.nullable(),
})
export type Review = z.infer<typeof ReviewSchema>

export const FindingInsertSchema = createInsertSchema(findingTable)
export type FindingInsert = z.infer<typeof FindingInsertSchema>

export const FindingSchema = createSelectSchema(findingTable)
export type Finding = z.infer<typeof FindingSchema>
