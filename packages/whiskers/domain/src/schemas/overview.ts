import { z } from 'zod'
import { OVERVIEW_RANGES } from '../values'
import { ProjectScopeSchema, QueryTextSchema } from './project'

export const OverviewRangeSchema = z.enum(OVERVIEW_RANGES)
export type OverviewRange = z.infer<typeof OverviewRangeSchema>

/**
 * `repository` scopes reviews, or `owner` for all of an organization's; a project scope without
 * either counts no reviews. `offset` is the reader's `getTimezoneOffset()`, so a daily bucket is
 * their day and not UTC's.
 */
export const OverviewQuerySchema = ProjectScopeSchema.extend({
  range: OverviewRangeSchema.default('7d'),
  repository: QueryTextSchema.max(200).optional(),
  owner: QueryTextSchema.max(100).optional(),
  offset: z.coerce
    .number()
    .int()
    .min(-14 * 60)
    .max(14 * 60)
    .default(0),
})
export type OverviewQuery = z.infer<typeof OverviewQuerySchema>
