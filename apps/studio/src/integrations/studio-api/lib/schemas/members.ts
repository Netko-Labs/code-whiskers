import { z } from 'zod'

export const viewerSchema = z.object({
  id: z.string(),
  name: z.string(),
  email: z.string(),
  image: z.string().nullish(),
  githubLogin: z.string().nullable().default(null),
  hasAccess: z.boolean().default(true),
})

export const githubLoginSchema = z.object({ login: z.string().nullable() })

export const memberSchema = z.object({
  id: z.string(),
  name: z.string(),
  image: z.string().nullable(),
  githubLogin: z.string().nullable().default(null),
  organizations: z.array(z.string()),
  lastSyncedAt: z.coerce.date(),
  lastActiveAt: z.coerce.date().nullable().default(null),
})

export const memberListSchema = z.array(memberSchema)
