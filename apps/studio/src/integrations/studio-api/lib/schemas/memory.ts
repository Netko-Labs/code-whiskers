import { z } from 'zod'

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

/** What became of the findings a note came from: they are dismissed while it stands. */
export const movedFindingsSchema = z
  .object({ status: z.enum(['open', 'dismissed']), count: z.number() })
  .nullish()

/** A change to a note, and the activity entry that takes it back. */
export const memoryChangeSchema = z.object({
  ok: z.boolean(),
  activityId: z.string().nullish(),
  findings: movedFindingsSchema,
})

const noteSnapshotSchema = z
  .object({
    kind: z.enum(MEMORY_KINDS),
    body: z.string(),
    status: z.enum(['active', 'retired']),
    repositoryId: z.number().nullish(),
    paths: z.array(z.string()).optional(),
  })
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
