import { z } from 'zod'

export const INTEGRATION_KINDS = ['slack', 'discord', 'webhook'] as const

export const integrationSchema = z.object({
  id: z.string(),
  installationId: z.number(),
  organization: z.string(),
  kind: z.enum(INTEGRATION_KINDS),
  name: z.string(),
  urlHost: z.string(),
  isReadable: z.boolean().optional(),
  lastDeliveredAt: z.coerce.date().nullable(),
  lastError: z.string().nullable(),
  createdAt: z.coerce.date(),
})

export const integrationListSchema = z.array(integrationSchema)

export const deliverySchema = z.object({
  delivered: z.number(),
  failed: z.number(),
  error: z.string().nullable().optional(),
})
