import { createSelectSchema } from 'drizzle-zod'
import type { z } from 'zod'
import { eventTable, issueTable, projectKeyTable, projectTable } from '../db'

export const ProjectSchema = createSelectSchema(projectTable)
export type Project = z.infer<typeof ProjectSchema>

export const ProjectKeySchema = createSelectSchema(projectKeyTable)
export type ProjectKey = z.infer<typeof ProjectKeySchema>

export const IssueSchema = createSelectSchema(issueTable)
export type Issue = z.infer<typeof IssueSchema>

export const EventSchema = createSelectSchema(eventTable)
export type Event = z.infer<typeof EventSchema>
