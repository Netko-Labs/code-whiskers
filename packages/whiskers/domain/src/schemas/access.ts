import { z } from 'zod'

/** By GitHub's numeric account id, never a login: those change hands. */
export const GithubAccessQuerySchema = z.object({
  account: z.coerce.number().int().positive(),
  /** A person just changed something on GitHub and is waiting on the answer. */
  fresh: z.stringbool().default(false),
})
