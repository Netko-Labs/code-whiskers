import { z } from 'zod'

/** Without both of them the provider is not offered. */
const SocialProviderSchema = z
  .object({ clientId: z.string(), clientSecret: z.string() })
  .transform((provider) => (provider.clientId && provider.clientSecret ? provider : undefined))

export const StudioConfigSchema = z.object({
  app: z.object({
    dev: z.boolean(),
    port: z.number(),
    baseUrl: z.string().url(),
    encryptionKey: z.string(),
  }),
  db: z.object({
    url: z.string(),
  }),
  whiskers: z.object({
    url: z.string().url(),
    internalToken: z.string(),
  }),
  observability: z.object({
    serviceName: z.string(),
    release: z.string(),
    environment: z.string(),
    dsn: z.string().optional(),
    tunnelDsns: z.array(z.string()),
  }),
  github: z.object({
    appSlug: z.string().min(1),
  }),
  auth: z.object({
    secret: z.string().optional(),
    emailAndPassword: z.object({
      enabled: z.boolean(),
    }),
    trustedOrigins: z.array(z.string()),
    socialProviders: z.object({
      github: SocialProviderSchema.optional(),
    }),
  }),
})

export type StudioConfig = z.infer<typeof StudioConfigSchema>
