import { type Project, projectTable, pullRequestTable } from '@code-whiskers/whiskers-domain'
import { db } from '@code-whiskers/whiskers-repository'
import { inArray, isNotNull } from 'drizzle-orm'
import { repositoryIdOf } from '../shared/studio'
import type { KnownName, ProjectLink } from './types'

/** Ids that were kept for another link say nothing about this one. */
export function linkOf(project: Project): ProjectLink | null {
  if (!project.repository) return null
  const isKnown = project.repositoryKnownAs === project.repository
  return {
    projectId: project.id,
    projectName: project.name,
    slug: project.repository,
    id: isKnown ? project.repositoryId : null,
    ownerId: isKnown ? project.repositoryOwnerId : null,
  }
}

export async function getLinks(): Promise<ProjectLink[]> {
  const projects = await db.select().from(projectTable).where(isNotNull(projectTable.repository))
  return projects.flatMap((project) => linkOf(project) ?? [])
}

/** An id its pull requests had says more than the name, which may be another repository's by now. */
export const withReviewedId = async (link: ProjectLink): Promise<ProjectLink> =>
  link.id === null ? { ...link, id: (await repositoryIdOf(link.slug)) ?? null } : link

/** What was ever reviewed, or of that only these, under the name its reviews have here. */
export async function getReviewed(ids?: number[]): Promise<KnownName[]> {
  const { repositoryId, owner, repo } = pullRequestTable
  const reviewed = await db
    .selectDistinct({ id: repositoryId, owner, repo })
    .from(pullRequestTable)
    .where(ids ? inArray(repositoryId, ids) : isNotNull(repositoryId))
  return reviewed.map((one) => ({ id: one.id, slug: `${one.owner}/${one.repo}`, ownerId: null }))
}
