import { z } from 'zod'

/** The pull requests that are merged together with one. `position` counts from 1 at the bottom. */
export const GithubStackSchema = z.object({
  number: z.number().int().positive(),
  position: z.number().int().positive().nullish(),
  /** The branch the whole stack goes to: a layer's own base is the branch of the one below. */
  base: z.object({ ref: z.string() }),
})
export type GithubStack = z.infer<typeof GithubStackSchema>

const GithubLayerSchema = z.object({
  number: z.number().int().positive(),
  state: z.string(),
  merged_at: z.string().nullish(),
  head: z.object({ ref: z.string(), sha: z.string() }),
  base: z.object({ ref: z.string() }),
})
export type GithubLayer = z.infer<typeof GithubLayerSchema>

/** Every pull request a stack ever had, the lowest first: those already merged stay in the list. */
export const GithubStackLayersSchema = z.object({ pull_requests: z.array(GithubLayerSchema) })

/**
 * How a merge that GitHub runs in the background stands. All but `pending` is its last word, and
 * `enqueued` means that it is in the merge queue, not merged. The `uuid` is what to ask by. When one
 * runs already, GitHub names that without a status, and does not document in which words: whatever we
 * cannot read is under way.
 */
export const GithubMergeSchema = z
  .object({
    status: z.enum(['pending', 'merged', 'enqueued', 'failed']).catch('pending'),
    uuid: z.string().nullish(),
    details: z
      .object({
        message: z.string().nullish(),
        uuid: z.string().nullish(),
        sha: z.string().nullish(),
      })
      .catch({}),
  })
  .catch({ status: 'pending', details: {} })
export type GithubMerge = z.infer<typeof GithubMergeSchema>
