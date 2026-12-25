import { z } from 'zod'

const WebhookAccountSchema = z.object({
  id: z.number(),
  login: z.string(),
  avatar_url: z.string().nullish(),
  type: z.string().nullish(),
})

/**
 * What every webhook of a GitHub App says about where it comes from. `installation` events describe
 * the account themselves, as one about its new login does; the others name the repository, whose
 * owner it is.
 */
export const InstallationWebhookSchema = z.object({
  action: z.string().nullish(),
  installation: z.object({ id: z.number(), account: WebhookAccountSchema.nullish() }).nullish(),
  account: WebhookAccountSchema.nullish(),
  repository: z.looseObject({ owner: WebhookAccountSchema.nullish() }).nullish(),
  /** Those an installation was let into, without their owner: it is the installation's account. */
  repositories_added: z.array(z.looseObject({})).nullish(),
  sender: z.object({ login: z.string() }).nullish(),
})
export type InstallationWebhook = z.infer<typeof InstallationWebhookSchema>
