import type { z } from 'zod'
import type {
  whiskersAnsweredFindingSchema,
  whiskersFindingSchema,
  whiskersMergeBriefSchema,
  whiskersNoteSchema,
  whiskersRerunAnswerSchema,
  whiskersReviewedRepositorySchema,
  whiskersReviewSchema,
  whiskersSeverityCountsSchema,
} from '../schemas'

export type WhiskersReview = z.infer<typeof whiskersReviewSchema>
export type WhiskersFinding = z.infer<typeof whiskersFindingSchema>
export type WhiskersAnsweredFinding = z.infer<typeof whiskersAnsweredFindingSchema>
export type WhiskersReviewedRepository = z.infer<typeof whiskersReviewedRepositorySchema>
export type WhiskersSeverityCounts = z.infer<typeof whiskersSeverityCountsSchema>
export type RerunAnswer = z.infer<typeof whiskersRerunAnswerSchema>
export type WhiskersNote = z.infer<typeof whiskersNoteSchema>
export type WhiskersMergeBrief = z.infer<typeof whiskersMergeBriefSchema>
