import { z } from 'zod'

/** By GitHub's numeric account id, never a login: those change hands. */
export const GithubAccessQuerySchema = z.object({
  account: z.coerce.number().int().positive(),
  /** A person just changed something on GitHub and is waiting on the answer. */
  fresh: z.stringbool().default(false),
})

/** What stands between this worker and GitHub, each as what to do about it; null when nothing does. */
export const GithubProblemsSchema = z.object({
  /** It cannot act as its App: nothing is read, reviewed or merged. */
  app: z.string().nullable(),
  /** It turns GitHub's webhooks away: nobody tells it about a push or a mention. */
  webhooks: z.string().nullable(),
})
export type GithubProblems = z.infer<typeof GithubProblemsSchema>
