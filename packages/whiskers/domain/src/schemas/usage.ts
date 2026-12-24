import { z } from 'zod'
import { DEFAULT_USAGE_DAYS, MAX_USAGE_DAYS } from '../values'

export const UsageQuerySchema = z.object({
  days: z.coerce.number().int().min(1).max(MAX_USAGE_DAYS).default(DEFAULT_USAGE_DAYS),
})
export type UsageQuery = z.infer<typeof UsageQuerySchema>
