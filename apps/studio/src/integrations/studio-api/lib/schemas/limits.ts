import { LimitsPatchSchema } from '@code-whiskers/studio-domain'
import { z } from 'zod'

export const limitsRecordSchema = z.object({
  /** A studio from before a limit does not name it. */
  limits: LimitsPatchSchema,
  updatedAt: z.coerce.date().nullable(),
})
