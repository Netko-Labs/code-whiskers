import { z } from 'zod'

const GithubIdSchema = z.coerce.number().int().positive()

/** A repository as GitHub describes it now. Its id outlives every name, its owner's every login. */
export const GithubRepositorySchema = z.object({
  id: GithubIdSchema,
  name: z.string().min(1),
  owner: z.object({ id: GithubIdSchema, login: z.string().min(1) }),
})
export type GithubRepository = z.infer<typeof GithubRepositorySchema>

/** Studio → whiskers: accounts, by GitHub's ids, where a repository has a name studio did not know. */
export const RenamedAccountsBodySchema = z.object({ accounts: z.array(GithubIdSchema).min(1) })
