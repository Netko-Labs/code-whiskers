import { z } from 'zod'

const WebhookAccountSchema = z.object({
  id: z.number(),
  login: z.string(),
  avatar_url: z.string().nullish(),
  type: z.string().nullish(),
})

/**
 * What every webhook of a GitHub App says about where it comes from. `installation` events describe
 * the account themselves; the others name the repository, whose owner it is.
 */
export const InstallationWebhookSchema = z.object({
  action: z.string().nullish(),
  installation: z.object({ id: z.number(), account: WebhookAccountSchema.nullish() }).nullish(),
  repository: z.object({ owner: WebhookAccountSchema.nullish() }).nullish(),
  sender: z.object({ login: z.string() }).nullish(),
})
export type InstallationWebhook = z.infer<typeof InstallationWebhookSchema>
