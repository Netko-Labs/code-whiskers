import { projectTable } from '@code-whiskers/whiskers-domain'
import { db } from '@code-whiskers/whiskers-repository'
import { asc } from 'drizzle-orm'

/** Who owns which project, for the default rules studio makes when an organization connects. */
export const getRuleProjects = () =>
  db
    .select({
      projectId: projectTable.id,
      name: projectTable.name,
      repository: projectTable.repository,
      createdAt: projectTable.createdAt,
      linkedAt: projectTable.repositoryLinkedAt,
    })
    .from(projectTable)
    .orderBy(asc(projectTable.createdAt), asc(projectTable.id))
