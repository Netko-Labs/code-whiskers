import { projectTable, releaseTable } from '@code-whiskers/whiskers-domain'
import { db } from '@code-whiskers/whiskers-repository'
import { and, eq, sql } from 'drizzle-orm'
import type { Found, ProjectLink } from './types'
import { isGivenAway, slugOf } from './utils'

/**
 * The link as GitHub has it now, and with it the releases that were of this repository. Not if
 * somebody linked the project otherwise since it was read.
 */
export const keepLink = (found: Found<ProjectLink>): Promise<void> =>
  db.transaction(async (tx) => {
    const { known: link, today } = found
    const repository = slugOf(today)
    const [kept] = await tx
      .update(projectTable)
      .set({
        repository,
        repositoryId: today.id,
        repositoryOwnerId: today.owner.id,
        repositoryKnownAs: repository,
        ...(isGivenAway(found) && { repositoryLinkedAt: new Date() }),
      })
      .where(and(eq(projectTable.id, link.projectId), eq(projectTable.repository, link.slug)))
      .returning({ id: projectTable.id })
    if (!kept || repository === link.slug) return
    await tx
      .update(releaseTable)
      .set({ repository })
      .where(
        and(
          eq(releaseTable.projectId, link.projectId),
          eq(sql`lower(${releaseTable.repository})`, link.slug.toLowerCase()),
        ),
      )
  })
