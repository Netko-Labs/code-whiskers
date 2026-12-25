import { createInsertSchema, createSelectSchema } from 'drizzle-zod'
import { z } from 'zod'
import { findingTable, pullRequestTable, reviewTable } from '../db'
import { ReadChangeSchema } from '../lib'
import { FINDING_ANSWERS } from '../values'

export const PullRequestSchema = createSelectSchema(pullRequestTable)
export type PullRequest = z.infer<typeof PullRequestSchema>

export const FindingInsertSchema = createInsertSchema(findingTable)
export type FindingInsert = z.infer<typeof FindingInsertSchema>

export const FindingSchema = createSelectSchema(findingTable)
export type Finding = z.infer<typeof FindingSchema>

const FindingAnswerSchema = z.object({
  how: z.enum(FINDING_ANSWERS),
  /** A login on GitHub, or the coding agent that objected; null when GitHub names nobody. */
  by: z.string().nullable(),
  /** When it was counted. */
  at: z.date(),
})
export type FindingAnswer = z.infer<typeof FindingAnswerSchema>

const AnsweredFindingSchema = FindingSchema.extend({
  fingerprint: z.string(),
  answer: FindingAnswerSchema,
})
export type AnsweredFinding = z.infer<typeof AnsweredFindingSchema>

export const ReviewSchema = createSelectSchema(reviewTable, {
  readChange: ReadChangeSchema.nullable(),
  answered: z.array(AnsweredFindingSchema),
})
export type Review = z.infer<typeof ReviewSchema>
