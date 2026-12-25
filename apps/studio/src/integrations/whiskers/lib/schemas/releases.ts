import { z } from 'zod'
import { whiskersIssueSchema } from './issues'
import { whiskersReviewSchema } from './reviews'

export const COMMIT_STATUSES = [
  'synced',
  'pending',
  'failed',
  'no-repository',
  'no-commit',
] as const

/** What a release brought, what came back in it, and what was resolved by it. */
export const RELEASE_ISSUE_LISTS = ['new', 'regressed', 'resolved'] as const

export const whiskersDeploySchema = z.object({
  id: z.string(),
  releaseId: z.string(),
  environment: z.string(),
  deployedAt: z.coerce.date(),
  url: z.string().nullable(),
  name: z.string().nullable(),
})

export const whiskersReleaseEnvironmentSchema = z.object({
  name: z.string(),
  isCurrent: z.boolean().default(false),
  /** Null when only events say it ran there. */
  deployedAt: z.coerce.date().nullable().default(null),
})

/** Optional counts are ones an older worker does not send. */
export const whiskersReleaseSchema = z.object({
  id: z.string(),
  projectId: z.string(),
  release: z.string(),
  environment: z.string().nullable(),
  environments: z.array(whiskersReleaseEnvironmentSchema).default([]),
  firstSeen: z.coerce.date(),
  lastSeen: z.coerce.date(),
  events: z.number(),
  issues: z.number(),
  newIssues: z.number(),
  newErrors: z.number().default(0),
  openNewIssues: z.number().optional(),
  openNewErrors: z.number().optional(),
  regressedIssues: z.number().optional(),
  openRegressedIssues: z.number().optional(),
  trend: z.array(z.number()).default([]),
  commitCount: z.number().default(0),
  lastDeploy: whiskersDeploySchema.nullable().default(null),
  repository: z.string().nullable().default(null),
  commitSha: z.string().nullable().default(null),
})
export const whiskersReleaseListSchema = z.array(whiskersReleaseSchema)

/** An older worker answers a page with everything it has: one page, and the last. */
export const whiskersReleasePageSchema = z.union([
  z.object({
    releases: whiskersReleaseListSchema,
    nextCursor: z.string().nullable(),
    total: z.number(),
    environments: z.array(z.string()).default([]),
  }),
  whiskersReleaseListSchema.transform((releases) => ({
    releases,
    nextCursor: null,
    total: releases.length,
    environments: [] as string[],
  })),
])

export const whiskersReviewVerdictSchema = whiskersReviewSchema.pick({
  id: true,
  status: true,
  verdict: true,
})

const commitFields = {
  sha: z.string(),
  message: z.string(),
  authorName: z.string(),
  authorLogin: z.string().nullable(),
  authorAvatar: z.string().nullable(),
  committedAt: z.coerce.date(),
  prNumber: z.number().nullable(),
  files: z.array(z.string()).default([]),
  /** One in a state this tab has never heard of is left out; the release still shows. */
  review: whiskersReviewVerdictSchema.nullable().default(null).catch(null),
}

export const whiskersReleaseCommitSchema = z.object({
  ...commitFields,
  suspectIssueIds: z.array(z.string()).default([]),
})

export const whiskersSuspectCommitSchema = z.object({
  ...commitFields,
  matchedFiles: z.array(z.string()).default([]),
})

export const whiskersDeployEntrySchema = whiskersDeploySchema.extend({
  version: z.string(),
  isActive: z.boolean(),
  isThisRelease: z.boolean(),
})

export const whiskersDeployPageSchema = z.object({
  deploys: z.array(whiskersDeployEntrySchema),
  nextCursor: z.string().nullable(),
  total: z.number(),
})

const nextCursorSchema = z.string().nullable().default(null)

export const whiskersReleaseDetailSchema = z.object({
  release: z.object({
    id: z.string(),
    projectId: z.string(),
    version: z.string(),
    repository: z.string().nullable(),
    commitSha: z.string().nullable(),
    firstSeen: z.coerce.date(),
    lastSeen: z.coerce.date(),
    createdAt: z.coerce.date(),
    commitsSyncedAt: z.coerce.date().nullable(),
  }),
  repository: z.string().nullable(),
  commitSha: z.string().nullable().default(null),
  previousVersion: z.string().nullable(),
  commitStatus: z.enum(COMMIT_STATUSES),
  stats: z.object({
    events: z.number(),
    issues: z.number(),
    users: z.number(),
    newIssues: z.number(),
    openNewIssues: z.number().optional(),
    openNewErrors: z.number().optional(),
    regressedIssues: z.number().optional(),
    openRegressedIssues: z.number().optional(),
    resolvedIssues: z.number().optional(),
    deploys: z.number().optional(),
  }),
  environments: z.array(whiskersReleaseEnvironmentSchema.extend({ count: z.number() })).default([]),
  histogram: z.array(z.object({ bucket: z.coerce.date(), count: z.number() })).default([]),
  newIssues: z.array(whiskersIssueSchema).default([]),
  regressedIssues: z.array(whiskersIssueSchema).default([]),
  resolvedIssues: z.array(whiskersIssueSchema).default([]),
  deploys: z.array(whiskersDeployEntrySchema).default([]),
  /** The lists above are first pages; these reach the rest. */
  cursors: z
    .object({
      new: nextCursorSchema,
      regressed: nextCursorSchema,
      resolved: nextCursorSchema,
      deploys: nextCursorSchema,
    })
    .default({ new: null, regressed: null, resolved: null, deploys: null }),
  commits: z.array(whiskersReleaseCommitSchema).default([]),
  isCommitsTruncated: z.boolean().default(false),
  compareUrl: z.string().nullable().default(null),
})

export const whiskersSuspectCommitsSchema = z.object({
  version: z.string().nullable(),
  repository: z.string().nullable().default(null),
  commitStatus: z.enum(COMMIT_STATUSES).nullable(),
  commits: z.array(whiskersSuspectCommitSchema).default([]),
})
