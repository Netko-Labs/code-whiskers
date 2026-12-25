import { z } from 'zod'
import { MAX_SCOPE_LENGTH, MAX_SCOPED_PROJECTS } from '../values'

/** Postgres takes no NUL in a parameter: asking with one is a bad request, not a failed query. */
export const QueryTextSchema = z.string().refine((text) => !text.includes('\0'), 'no NUL')

/** No name on GitHub is `.` or `..`, which would lead elsewhere in an address. */
export const RepositorySlugSchema = z
  .string()
  .trim()
  .regex(/^(?!\.{1,2}\/)[\w.-]+\/(?!\.{1,2}$)[\w.-]+$/, 'owner/name')
  .max(200)

const ProjectNameSchema = z.string().trim().min(1).max(80)
const KeyLabelSchema = z.string().trim().min(1).max(60)

export const ProjectCreateSchema = z.object({
  name: ProjectNameSchema,
  repository: RepositorySlugSchema.nullable().optional(),
})

const hasAnyField = (patch: Record<string, unknown>) =>
  Object.values(patch).some((value) => value !== undefined)

export const ProjectUpdateSchema = z
  .object({
    name: ProjectNameSchema.optional(),
    repository: RepositorySlugSchema.nullable().optional(),
  })
  .refine(hasAnyField, 'nothing to change')
export type ProjectUpdate = z.infer<typeof ProjectUpdateSchema>

export const ProjectKeyCreateSchema = z.object({ label: KeyLabelSchema })

export const ProjectKeyUpdateSchema = z
  .object({
    label: KeyLabelSchema.optional(),
    isEnabled: z.boolean().optional(),
  })
  .refine(hasAnyField, 'nothing to change')

export const ProjectParamsSchema = z.object({ projectId: QueryTextSchema.min(1).max(200) })
export const ProjectKeyParamsSchema = ProjectParamsSchema.extend({ keyId: z.guid() })
export type ProjectKeyUpdate = z.infer<typeof ProjectKeyUpdateSchema>

const TOO_MANY_PROJECTS = `at most ${MAX_SCOPED_PROJECTS} projects at once`

/**
 * Comma-separated project ids: a repository or an organization can span more than one project. Too
 * many are refused, never cut: an answer about some of them would read as one about all.
 */
export const ProjectScopeSchema = z.object({
  projectId: QueryTextSchema.max(MAX_SCOPE_LENGTH, TOO_MANY_PROJECTS)
    .refine((ids) => ids.split(',').length <= MAX_SCOPED_PROJECTS, TOO_MANY_PROJECTS)
    .optional(),
})

export const ReviewRerunSchema = z.object({
  owner: z.string().min(1).max(100),
  repo: z.string().min(1).max(100),
  prNumber: z.coerce.number().int().positive(),
})

export const ReviewIdParamSchema = z.object({ reviewId: z.string().uuid() })
