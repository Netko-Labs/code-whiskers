import { z } from 'zod'

export const apiKeySchema = z.object({
  id: z.string(),
  name: z.string(),
  prefix: z.string(),
  scope: z.enum(['read', 'loop']).default('read'),
  lastUsedAt: z.coerce.date().nullable(),
  revokedAt: z.coerce.date().nullable(),
  createdAt: z.coerce.date(),
})

export const apiKeyListSchema = z.array(apiKeySchema)

export const createdKeySchema = z.object({ id: z.string(), key: z.string() })
