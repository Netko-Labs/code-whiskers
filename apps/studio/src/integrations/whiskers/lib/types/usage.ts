import type { z } from 'zod'
import type { usageDaySchema } from '../schemas'

export type UsageDay = z.infer<typeof usageDaySchema>
