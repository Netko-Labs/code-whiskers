import { z } from 'zod'

/** `files` by path: the git ids of the versions before and after it, and where each hunk begins. */
export const ReadChangeSchema = z.object({
  fingerprint: z.string(),
  files: z.record(
    z.string(),
    z.object({ from: z.string(), to: z.string(), starts: z.array(z.number()) }),
  ),
})
export type ReadChange = z.infer<typeof ReadChangeSchema>
