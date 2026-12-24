import { z } from 'zod'

/** `fresh=1`: a person asked, so the worker must not answer from its cache. */
export const GithubSyncQuerySchema = z.object({ fresh: z.stringbool().optional() })

/** What the worker answers for one GitHub account at `/internal/github/access`. */
export const GithubAccessSchema = z.object({
  organizations: z.array(
    z.object({
      installationId: z.number(),
      accountId: z.number(),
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
  // A worker one deploy behind sends neither: nothing is pruned on its word.
  installed: z
    .array(z.object({ installationId: z.number(), repositoryIds: z.array(z.number()) }))
    .default([]),
  unreadInstallationIds: z.array(z.number()).default([]),
})
