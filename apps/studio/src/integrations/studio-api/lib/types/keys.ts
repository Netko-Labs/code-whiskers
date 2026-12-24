import type { z } from 'zod'
import type { apiKeySchema } from '../schemas'

export type ApiKey = z.infer<typeof apiKeySchema>
