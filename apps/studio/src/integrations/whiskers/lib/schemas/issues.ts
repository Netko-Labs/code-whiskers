import { z } from 'zod'

const ISSUE_STATUSES = ['unresolved', 'resolved', 'archived'] as const

export const ISSUE_STATUS_FILTERS = [...ISSUE_STATUSES, 'all'] as const

export const ISSUE_BADGES = ['new', 'regressed', 'returned', 'spiking'] as const

export const ISSUE_SORTS = ['last_seen', 'first_seen', 'events', 'users'] as const

export const ISSUE_PERIODS = ['24h', '14d'] as const

export const whiskersIssueSchema = z
  .object({
    id: z.string(),
    projectId: z.string(),
    fingerprint: z.string(),
    title: z.string(),
    level: z.string(),
    status: z.enum(ISSUE_STATUSES),
    eventCount: z.number(),
    userCount: z.number().default(0),
    firstSeen: z.coerce.date(),
    lastSeen: z.coerce.date(),
    firstRelease: z.string().nullable().default(null),
    lastRelease: z.string().nullable().default(null),
    resolvedInRelease: z.string().nullable().default(null),
    resolvedAt: z.coerce.date().nullable().default(null),
    archivedUntil: z.coerce.date().nullable().default(null),
    archiveUntilEvents: z.number().nullable().default(null),
    archiveUntilUsers: z.number().nullable().default(null),
    regressedAt: z.coerce.date().nullable().default(null),
    regressedRelease: z.string().nullish(),
    unarchivedAt: z.coerce.date().nullable().default(null),
    badges: z.array(z.string()).default([]),
    isReturned: z.boolean().default(false),
    trend: z.array(z.number()).default([]),
    lastHourEvents: z.number().nullish(),
    culprit: z.string().nullable().default(null),
  })
  // `returned` comes apart: the consoles before this one refuse a list with a badge they don't know.
  .transform(({ isReturned, badges, ...issue }) => ({
    ...issue,
    badges: ISSUE_BADGES.filter((badge) =>
      badge === 'returned' ? isReturned || badges.includes(badge) : badges.includes(badge),
    ),
  }))

export const whiskersIssuePageSchema = z.object({
  issues: z.array(whiskersIssueSchema),
  nextCursor: z.string().nullable(),
  total: z.number(),
})

export const whiskersIssueDetailSchema = z.object({
  issue: whiskersIssueSchema,
  environments: z.array(z.object({ name: z.string(), count: z.number() })).default([]),
  releases: z
    .array(z.object({ name: z.string(), count: z.number(), firstSeen: z.coerce.date() }))
    .default([]),
  tags: z
    .array(
      z.object({
        key: z.string(),
        values: z.array(z.object({ value: z.string(), count: z.number() })),
      }),
    )
    .default([]),
  histogram: z.array(z.object({ bucket: z.coerce.date(), count: z.number() })).default([]),
})

export const whiskersEnvironmentsSchema = z.object({
  environments: z.array(z.string()),
  /** What each project names, unless the worker is from before it said. */
  projects: z
    .array(
      z.object({
        projectId: z.string(),
        environments: z.array(z.string()),
        /** Without `test`, where only the console's own test event names it. */
        appEnvironments: z.array(z.string()),
        /** Some of its events name none. */
        hasUnnamed: z.boolean(),
      }),
    )
    .optional(),
})
