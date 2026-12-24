import { z } from 'zod'

export const IdParamSchema = z.object({ id: z.string().uuid() })
export const RepoQuerySchema = z.object({ repo: z.string().min(3) })

export const InstallationIdParamSchema = z.object({ id: z.coerce.number().int().positive() })

export const RepositoryIdParamSchema = z.object({ id: z.coerce.number().int().positive() })
export const RepositoryWatchSchema = z
  .object({
    isWatched: z.boolean().optional(),
    isAgentMergeAllowed: z.boolean().optional(),
    isDocsOnlySkipped: z.boolean().optional(),
    docsPaths: z.array(z.string().trim().min(1).max(200)).max(30).optional(),
  })
  .refine((patch) => Object.keys(patch).length > 0, 'nothing to change')
