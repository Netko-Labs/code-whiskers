import {
  CatalogModelSchema,
  ReviewerCredentialNameSchema,
  ReviewerSettingsSchema,
} from '@code-whiskers/studio-domain'
import { z } from 'zod'

export const organizationSchema = z.object({
  installationId: z.number(),
  login: z.string(),
  name: z.string().nullable(),
  avatarUrl: z.string().nullable(),
  accountType: z.enum(['User', 'Organization']),
  syncedAt: z.coerce.date(),
})

export const repositorySchema = z.object({
  id: z.number(),
  installationId: z.number(),
  owner: z.string(),
  name: z.string(),
  isPrivate: z.boolean(),
  isWatched: z.boolean(),
  isAgentMergeAllowed: z.boolean().default(false),
  isDocsOnlySkipped: z.boolean().default(true),
  docsPaths: z.array(z.string()).default(['*.md', 'docs/**']),
  language: z.string().nullable(),
  defaultBranch: z.string().nullable(),
  pushedAt: z.coerce.date().nullable(),
  syncedAt: z.coerce.date(),
})

export const organizationListSchema = z.array(organizationSchema)
export const repositoryListSchema = z.array(repositorySchema)

export const syncResultSchema = z.object({
  organizations: z.number(),
  repositories: z.number(),
  skipped: z.literal('no-github-account').optional(),
})

export const TRIAGE_STATUSES = [
  'open',
  'resolved',
  'archived',
  'snoozed',
  'tracked',
  'approved',
  'dismissed',
] as const
export const TRIAGE_ITEM_KINDS = ['issue', 'review', 'log', 'finding'] as const

export const viewerSchema = z.object({
  id: z.string(),
  name: z.string(),
  email: z.string(),
  image: z.string().nullish(),
})

export const githubLoginSchema = z.object({ login: z.string().nullable() })

export const triageRecordSchema = z.object({
  scope: z.string(),
  itemKind: z.enum(TRIAGE_ITEM_KINDS),
  itemRef: z.string(),
  status: z.enum(TRIAGE_STATUSES),
  assigneeUserId: z.string().nullable(),
  snoozedUntil: z.coerce.date().nullable(),
  note: z.string().nullable(),
  updatedAt: z.coerce.date(),
})
export const triageRecordListSchema = z.array(triageRecordSchema)

export const RESOLVE_MODES = ['now', 'next_release'] as const
export const ARCHIVE_MODES = ['forever', 'until', 'events', 'users'] as const

/** What whiskers mirrors after a decision; it computes the release and archive targets itself. */
export const issueLifecycleSchema = z.object({
  id: z.string(),
  projectId: z.string(),
  status: z.enum(['unresolved', 'resolved', 'archived']),
  resolvedInRelease: z.string().nullable(),
  resolvedAt: z.coerce.date().nullable(),
  archivedUntil: z.coerce.date().nullable(),
  archiveUntilEvents: z.number().nullable(),
  archiveUntilUsers: z.number().nullable(),
  regressedAt: z.coerce.date().nullable(),
  eventCount: z.number(),
  userCount: z.number(),
  lastRelease: z.string().nullable(),
})

/** `mirrored: false` — studio saved the decision but whiskers has not caught up yet. */
export const issueLifecycleResultSchema = z.object({
  issues: z.array(issueLifecycleSchema),
  mirrored: z.boolean(),
})

export const TRIAGE_ACTIVITY_KINDS = [
  'resolved',
  'unresolved',
  'archived',
  'regressed',
  'unarchived',
  'assigned',
  'commented',
] as const

/** Activity and comments merged, oldest first; a null actor is CodeWhiskers itself. */
export const triageActivitySchema = z.object({
  id: z.string(),
  kind: z.string(),
  actorUserId: z.string().nullable().default(null),
  actorName: z.string().nullable().default(null),
  actorImage: z.string().nullable().default(null),
  data: z.record(z.string(), z.unknown()).nullable().default(null),
  body: z.string().nullable().default(null),
  createdAt: z.coerce.date(),
})
export const triageActivityListSchema = z.array(triageActivitySchema)

/** Newest first, across every item the user can see; the item says where it happened. */
export const recentTriageActivitySchema = triageActivitySchema.omit({ body: true }).extend({
  scope: z.string(),
  itemKind: z.enum(TRIAGE_ITEM_KINDS),
  itemRef: z.string(),
})
export const recentTriageActivityListSchema = z.array(recentTriageActivitySchema)

export const memberSchema = z.object({
  id: z.string(),
  name: z.string(),
  image: z.string().nullable(),
  githubLogin: z.string().nullable().default(null),
  role: z.enum(['owner', 'member']).default('member'),
  organizations: z.array(z.string()),
  lastSyncedAt: z.coerce.date(),
  lastActiveAt: z.coerce.date().nullable().default(null),
})
export const memberListSchema = z.array(memberSchema)

export const triageCommentSchema = z.object({
  id: z.string(),
  body: z.string(),
  createdAt: z.coerce.date(),
  authorUserId: z.string().nullable(),
  authorName: z.string().nullable(),
  authorImage: z.string().nullable(),
})
export const triageCommentListSchema = z.array(triageCommentSchema)

export const okSchema = z.object({ ok: z.boolean() })
export const createdSchema = z.object({ id: z.string() })

export const instanceSettingsSchema = z.object({
  name: z.string(),
  updatedAt: z.coerce.date().nullable().default(null),
})

export const instanceSchema = instanceSettingsSchema.extend({
  baseUrl: z.string().default(''),
  release: z.string().default(''),
  environment: z.string().default(''),
  githubApp: z.object({ slug: z.string(), url: z.string(), installUrl: z.string() }),
})

export const reviewerSettingsRecordSchema = z.object({
  settings: ReviewerSettingsSchema,
  credentials: z.array(
    z.object({
      name: ReviewerCredentialNameSchema,
      isSet: z.boolean(),
      updatedAt: z.coerce.date().nullable(),
    }),
  ),
  updatedAt: z.coerce.date().nullable(),
})

export const modelCatalogSchema = z.object({ models: z.array(CatalogModelSchema) })

export const instanceHealthSchema = z.object({
  status: z.enum(['ok', 'degraded', 'unreachable']),
  latencyMs: z.number().nullable(),
  checkedAt: z.coerce.date(),
  release: z.string().nullable(),
})

export const studioStorageSchema = z.object({
  databaseBytes: z.number(),
  stores: z.array(
    z.object({
      table: z.string(),
      bytes: z.number(),
      rows: z.number(),
      oldest: z.coerce.date().nullable(),
    }),
  ),
})

export const MEMORY_KINDS = ['rule', 'dont_flag', 'lesson', 'context', 'preference'] as const

export const memoryNoteSchema = z.object({
  id: z.string(),
  installationId: z.number(),
  organization: z.string(),
  repositoryId: z.number().nullable(),
  repository: z.string().nullable(),
  kind: z.enum(MEMORY_KINDS),
  body: z.string(),
  paths: z.array(z.string()),
  source: z.enum(['human', 'review', 'fix', 'agent']),
  sourceUrl: z.string().nullable(),
  authorName: z.string().nullable(),
  status: z.enum(['active', 'retired']),
  uses: z.number(),
  lastUsedAt: z.coerce.date().nullable(),
  createdAt: z.coerce.date(),
  updatedAt: z.coerce.date(),
})
export const memoryNoteListSchema = z.array(memoryNoteSchema)

const noteSnapshotSchema = z
  .object({ kind: z.enum(MEMORY_KINDS), body: z.string(), status: z.enum(['active', 'retired']) })
  .nullable()

export const memoryActivitySchema = z.object({
  id: z.string(),
  installationId: z.number(),
  organization: z.string(),
  noteId: z.string(),
  action: z.enum(['created', 'edited', 'retired', 'restored', 'deleted', 'undone']),
  actorName: z.string().nullable(),
  before: noteSnapshotSchema,
  after: noteSnapshotSchema,
  undoneAt: z.coerce.date().nullable(),
  createdAt: z.coerce.date(),
})
export const memoryActivityListSchema = z.array(memoryActivitySchema)

export const apiKeySchema = z.object({
  id: z.string(),
  name: z.string(),
  prefix: z.string(),
  scope: z.enum(['read', 'loop']).default('read'),
  lastUsedAt: z.coerce.date().nullable(),
  revokedAt: z.coerce.date().nullable(),
  createdAt: z.coerce.date(),
})
export const apiKeyListSchema = z.array(apiKeySchema)
export const createdKeySchema = z.object({ id: z.string(), key: z.string() })

export const INTEGRATION_KINDS = ['slack', 'discord', 'webhook'] as const

export const integrationSchema = z.object({
  id: z.string(),
  installationId: z.number(),
  organization: z.string(),
  kind: z.enum(INTEGRATION_KINDS),
  name: z.string(),
  urlHost: z.string(),
  lastDeliveredAt: z.coerce.date().nullable(),
  lastError: z.string().nullable(),
  createdAt: z.coerce.date(),
})
export const integrationListSchema = z.array(integrationSchema)
export const deliverySchema = z.object({
  delivered: z.number(),
  failed: z.number(),
  error: z.string().nullable().optional(),
})

export const SAVED_QUERY_SECTIONS = ['live-logs', 'traces', 'issues'] as const

export const savedQuerySchema = z.object({
  id: z.string(),
  name: z.string(),
  section: z.enum(SAVED_QUERY_SECTIONS),
  tab: z.number(),
  query: z.string().nullable(),
  service: z.string().nullable(),
  params: z.record(z.string(), z.unknown()).default({}),
  createdAt: z.coerce.date(),
})
export const savedQueryListSchema = z.array(savedQuerySchema)
