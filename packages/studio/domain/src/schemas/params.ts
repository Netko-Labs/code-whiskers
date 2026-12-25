import { z } from 'zod'
import { MAX_PATH_PATTERN_LENGTH, MAX_PATH_PATTERNS } from '../values'

export const IdParamSchema = z.object({ id: z.string().uuid() })

export const InstallationIdParamSchema = z.object({ id: z.coerce.number().int().positive() })

export const RepositoryIdParamSchema = z.object({ id: z.coerce.number().int().positive() })

/** Patterns as in a `.gitignore`, one list for each question a repository answers with paths. */
const PathPatternsSchema = z
  .array(
    z
      .string()
      .trim()
      .min(1)
      .max(
        MAX_PATH_PATTERN_LENGTH,
        `A pattern holds ${MAX_PATH_PATTERN_LENGTH} characters at most.`,
      ),
  )
  .max(MAX_PATH_PATTERNS, `A list holds ${MAX_PATH_PATTERNS} patterns at most.`)

export const RepositoryWatchSchema = z
  .object({
    isWatched: z.boolean().optional(),
    isAgentMergeAllowed: z.boolean().optional(),
    isDocsOnlySkipped: z.boolean().optional(),
    docsPaths: PathPatternsSchema.optional(),
    unreviewedPaths: PathPatternsSchema.optional(),
  })
  .refine((patch) => Object.keys(patch).length > 0, 'nothing to change')
export type RepositoryWatch = z.infer<typeof RepositoryWatchSchema>
