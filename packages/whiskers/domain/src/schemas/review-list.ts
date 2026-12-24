import { z } from 'zod'

/** What a reader that names no status can parse: one it does not know fails its whole list. */
const FIRST_STATUSES = ['pending', 'running', 'completed', 'failed']

/** The statuses the reader knows, comma-separated; reviews in any other are left out. */
export const KnownStatusesSchema = z
  .string()
  .max(200)
  .transform((names) => names.split(','))

export const ReviewStatusesSchema = z.object({
  status: KnownStatusesSchema.default(FIRST_STATUSES),
})
