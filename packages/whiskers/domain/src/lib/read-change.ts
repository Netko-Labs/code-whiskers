import { z } from 'zod'

/**
 * `files` by path: the git ids of its versions, before and after, and of each run of changed lines
 * where it `starts` and how many of them the file has now. Older rows have no `lengths`.
 * `fingerprint` is empty when nobody can tell whether another commit has the same change.
 */
export const ReadChangeSchema = z.object({
  fingerprint: z.string(),
  headers: z
    .array(
      z.object({
        path: z.string(),
        added: z.boolean(),
        deleted: z.boolean(),
        renamedFrom: z.string().optional(),
        oldMode: z.string().optional(),
      }),
    )
    .optional(),
  files: z.record(
    z.string(),
    z.object({
      from: z.string(),
      to: z.string(),
      starts: z.array(z.number()),
      lengths: z.array(z.number()).optional(),
    }),
  ),
})
export type ReadChange = z.infer<typeof ReadChangeSchema>
