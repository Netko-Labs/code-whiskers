import { z } from 'zod'

/** `fresh=1`: a person asked, so the worker must not answer from its cache. */
export const GithubSyncQuerySchema = z.object({ fresh: z.stringbool().optional() })

/** GitHub's id of the repository whiskers speaks of. Older workers send only its name. */
export const RepositoryIdSchema = z.coerce.number().int().positive().optional()

/** Whiskers asking whether, and how, to review a repository. */
export const RepositorySettingsQuerySchema = z.object({
  repo: z.string().min(1),
  repositoryId: RepositoryIdSchema,
})

const GithubIdSchema = z.number().int().positive()

/**
 * Whiskers → studio: what GitHub calls these accounts now, and in each every repository that the App
 * may read. The ids are GitHub's and outlive the names. `was` is the name the worker had for one
 * until now. Without any account it only asks whether names are taken here.
 */
export const AccountNamesBodySchema = z.object({
  accounts: z.array(
    z.object({
      id: GithubIdSchema,
      login: z.string().min(1),
      repositories: z.array(
        z.object({
          id: GithubIdSchema,
          name: z.string().min(1),
          was: z.string().min(1).optional(),
        }),
      ),
    }),
  ),
})
export type AccountNames = z.infer<typeof AccountNamesBodySchema>['accounts'][number]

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
