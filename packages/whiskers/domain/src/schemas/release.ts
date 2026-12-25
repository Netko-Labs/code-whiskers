import { z } from 'zod'
import {
  COMMIT_SHA_PATTERN,
  DEFAULT_RELEASE_PAGE,
  FIRST_UNIX_MS,
  MAX_ENVIRONMENT_LENGTH,
  MAX_ENVIRONMENT_LIST_LENGTH,
  MAX_RELEASE_PAGE,
  MAX_VERSION_LENGTH,
  RELEASE_ISSUE_LISTS,
} from '../values'
import {
  ProjectParamsSchema,
  ProjectScopeSchema,
  QueryTextSchema,
  RepositorySlugSchema,
} from './project'

const VersionSchema = QueryTextSchema.trim().min(1).max(MAX_VERSION_LENGTH)
const EnvironmentSchema = QueryTextSchema.trim().min(1).max(MAX_ENVIRONMENT_LENGTH)
const CursorTokenSchema = z.string().max(400).optional()
const PageLimitSchema = z.coerce.number().int().min(1).max(MAX_RELEASE_PAGE)

const DeployTimeSchema = z.preprocess(
  (value) => (typeof value === 'number' && value < FIRST_UNIX_MS ? value * 1000 : value),
  z.coerce.date('a time like 2026-12-25T14:00:00Z'),
)

/** CI or Coolify after a deploy: `POST /api/:projectId/deploys`, authenticated by a client key. */
export const DeployBodySchema = z.object({
  version: VersionSchema,
  environment: EnvironmentSchema,
  /** Shown as a link in the console, so only a web address will do. */
  url: z
    .url({ protocol: /^https?$/ })
    .max(500)
    .optional(),
  name: z.string().trim().min(1).max(200).optional(),
  repository: RepositorySlugSchema.optional(),
  commitSha: z.string().trim().regex(COMMIT_SHA_PATTERN, 'a git sha').optional(),
  deployedAt: DeployTimeSchema.nullish(),
})
export type DeployBody = z.infer<typeof DeployBodySchema>

export const ReleaseListQuerySchema = ProjectScopeSchema.extend({
  /** Part of a version, or of the commit it was built from. */
  q: QueryTextSchema.max(200).optional(),
  /** One environment, or several separated by commas: releases that reached any of them. */
  environment: QueryTextSchema.max(MAX_ENVIRONMENT_LIST_LENGTH).optional(),
  /** Only releases that still have an unresolved issue they brought, or brought back. */
  open: z.enum(['true', 'false']).optional(),
  cursor: CursorTokenSchema,
  /** Without it the answer is a plain array of the newest releases, as it was before paging. */
  limit: PageLimitSchema.optional(),
})
export type ReleaseListQuery = z.infer<typeof ReleaseListQuerySchema>

export const ReleaseDetailQuerySchema = ProjectParamsSchema.extend({ version: VersionSchema })
export type ReleaseDetailQuery = z.infer<typeof ReleaseDetailQuerySchema>

export const ReleaseDeploysQuerySchema = ReleaseDetailQuerySchema.extend({
  cursor: CursorTokenSchema,
  limit: PageLimitSchema.default(DEFAULT_RELEASE_PAGE),
})
export type ReleaseDeploysQuery = z.infer<typeof ReleaseDeploysQuerySchema>

export const ReleaseIssuesQuerySchema = ReleaseDeploysQuerySchema.extend({
  list: z.enum(RELEASE_ISSUE_LISTS),
})
export type ReleaseIssuesQuery = z.infer<typeof ReleaseIssuesQuerySchema>
