import { z } from 'zod'
import { RepositorySlugSchema } from './project'

/** News of a commit GitHub's merge queue built, where it waits for the required checks. */
export const MergeGroupEventSchema = z.object({
  /** `checks_requested`, or `destroyed` once the queue is done with the commit. */
  action: z.string(),
  /** `head_ref` is the whole name of the queue's own branch, `refs/heads/` included. */
  merge_group: z.object({ head_sha: z.string(), head_ref: z.string() }),
  repository: z.object({ id: z.number().int(), full_name: RepositorySlugSchema }),
})
export type MergeGroupEvent = z.infer<typeof MergeGroupEventSchema>
