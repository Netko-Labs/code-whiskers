import { issueTable, projectKeyTable, projectTable } from '@code-whiskers/whiskers-domain'
import { db } from '@code-whiskers/whiskers-repository'
import { asc, count, eq, sql } from 'drizzle-orm'
import { getRefusedToday } from '../usage'
import type { ProjectSummary } from './types'

const PROJECT_COLUMNS = {
  id: projectTable.id,
  name: projectTable.name,
  repository: projectTable.repository,
  createdAt: projectTable.createdAt,
  lastEventAt: projectTable.lastEventAt,
  lastLogAt: projectTable.lastLogAt,
  lastSpanAt: projectTable.lastSpanAt,
}

/** Projects with their keys and how much they have sent: a DSN is only useful next to proof. */
async function summaries(projectId?: string): Promise<ProjectSummary[]> {
  const [projects, keys, issues, refused] = await Promise.all([
    db
      .select(PROJECT_COLUMNS)
      .from(projectTable)
      .where(projectId ? eq(projectTable.id, projectId) : undefined)
      .orderBy(asc(projectTable.createdAt), asc(projectTable.id)),
    db
      .select()
      .from(projectKeyTable)
      .where(projectId ? eq(projectKeyTable.projectId, projectId) : undefined)
      .orderBy(asc(projectKeyTable.createdAt)),
    db
      .select({
        projectId: issueTable.projectId,
        all: count(),
        open: sql<number>`(count(*) filter (where ${issueTable.status} = 'unresolved'))::int`,
      })
      .from(issueTable)
      .where(projectId ? eq(issueTable.projectId, projectId) : undefined)
      .groupBy(issueTable.projectId),
    getRefusedToday(),
  ])
  const issuesBy = new Map(issues.map((row) => [row.projectId, row]))
  return projects.map((project) => ({
    ...project,
    keys: keys.filter((key) => key.projectId === project.id),
    issues: issuesBy.get(project.id)?.all ?? 0,
    openIssues: issuesBy.get(project.id)?.open ?? 0,
    refusedToday: refused.get(project.id) ?? null,
  }))
}

export const getProjects = (): Promise<ProjectSummary[]> => summaries()

export const getProjectSummary = async (id: string): Promise<ProjectSummary | undefined> =>
  (await summaries(id))[0]

export const getProjectKeys = (projectId: string) =>
  db
    .select()
    .from(projectKeyTable)
    .where(eq(projectKeyTable.projectId, projectId))
    .orderBy(asc(projectKeyTable.createdAt))
