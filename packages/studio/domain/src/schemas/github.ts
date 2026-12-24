import { z } from 'zod'

/** `fresh=1`: a person asked, so the worker must not answer from its cache. */
export const GithubSyncQuerySchema = z.object({ fresh: z.stringbool().optional() })

/** What the worker answers for one GitHub login at `/internal/github/access`. */
export const GithubAccessSchema = z.object({
  organizations: z.array(
    z.object({
      installationId: z.number(),
      login: z.string(),
      name: z.string().nullable(),
      avatarUrl: z.string().nullable(),
      accountType: z.enum(['User', 'Organization']),
    }),
  ),
  repositories: z.array(
    z.object({
      id: z.number(),
      installationId: z.number(),
      owner: z.string(),
      name: z.string(),
      isPrivate: z.boolean(),
      language: z.string().nullable(),
      defaultBranch: z.string().nullable(),
      pushedAt: z.coerce.date().nullable(),
    }),
  ),
  listedInstallationIds: z.array(z.number()),
  // A worker one deploy behind does not send it.
  unreadInstallationIds: z.array(z.number()).default([]),
})
