import { z } from 'zod'
import { MAX_DOCS_PATH_LENGTH, MAX_DOCS_PATHS } from '../values'

export const IdParamSchema = z.object({ id: z.string().uuid() })
export const RepoQuerySchema = z.object({ repo: z.string().min(3) })

export const InstallationIdParamSchema = z.object({ id: z.coerce.number().int().positive() })

export const RepositoryIdParamSchema = z.object({ id: z.coerce.number().int().positive() })
export const RepositoryWatchSchema = z
  .object({
    isWatched: z.boolean().optional(),
    isAgentMergeAllowed: z.boolean().optional(),
    isDocsOnlySkipped: z.boolean().optional(),
    docsPaths: z
      .array(
        z
          .string()
          .trim()
          .min(1)
          .max(MAX_DOCS_PATH_LENGTH, `A pattern holds ${MAX_DOCS_PATH_LENGTH} characters at most.`),
      )
      .max(MAX_DOCS_PATHS, `A repository holds ${MAX_DOCS_PATHS} patterns at most.`)
      .optional(),
  })
  .refine((patch) => Object.keys(patch).length > 0, 'nothing to change')
