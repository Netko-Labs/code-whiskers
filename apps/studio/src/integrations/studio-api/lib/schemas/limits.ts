import { LimitsSchema } from '@code-whiskers/studio-domain'
import { z } from 'zod'

export const limitsRecordSchema = z.object({
  limits: LimitsSchema,
  updatedAt: z.coerce.date().nullable(),
})
