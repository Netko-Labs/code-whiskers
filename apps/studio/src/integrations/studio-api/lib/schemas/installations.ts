import { z } from 'zod'

export const installationSchema = z.object({
  installationId: z.number(),
  login: z.string(),
  name: z.string().nullable(),
  avatarUrl: z.string().nullable(),
  accountType: z.enum(['User', 'Organization']),
  status: z.enum(['approved', 'waiting', 'ignored']),
  isMine: z.boolean(),
  installedBy: z.string().nullable(),
  requestedAt: z.coerce.date().nullable(),
  syncedAt: z.coerce.date().nullable(),
  uninstalledAt: z.coerce.date().nullable().default(null),
  members: z.number(),
  repositories: z.number(),
  watched: z.number(),
})

export const installationListSchema = z.array(installationSchema)
