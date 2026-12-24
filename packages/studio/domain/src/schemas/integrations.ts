import { z } from 'zod'

export const INTEGRATION_KINDS = ['slack', 'discord', 'webhook'] as const

const DestinationFields = {
  kind: z.enum(INTEGRATION_KINDS),
  name: z.string().trim().min(1).max(80),
  url: z
    .string()
    .trim()
    .max(2_000)
    .url()
    .refine((url) => url.startsWith('https://'), 'The webhook URL must use https'),
}

export const IntegrationCreateSchema = z.object({
  installationId: z.coerce.number().int().positive(),
  ...DestinationFields,
})
export type IntegrationCreate = z.infer<typeof IntegrationCreateSchema>

/** Without a `url` the stored one stays: nobody can read it back to retype it. */
export const IntegrationUpdateSchema = z
  .object(DestinationFields)
  .partial()
  .refine((patch) => Object.keys(patch).length > 0, 'nothing to change')
export type IntegrationUpdate = z.infer<typeof IntegrationUpdateSchema>
