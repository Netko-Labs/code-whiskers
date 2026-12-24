import { deployTable, type Release, type ReleaseDeploysQuery } from '@code-whiskers/whiskers-domain'
import { db } from '@code-whiskers/whiskers-repository'
import { and, count, desc, eq, sql } from 'drizzle-orm'
import { pairKey } from '../../releases'
import { encodeCursor } from '../tracker/utils'
import { findRelease } from './find-release'
import { releaseCurrentsOf } from './release-currents'
import type { DeployPage, PageOf, ReleaseCurrents } from './types'
import { cursorOf } from './utils'

/** The release's own deploys, newest first, each marked when its environment still runs it. */
export async function releaseDeployPageOf(
  release: Release,
  { byEnvironment }: ReleaseCurrents,
  { cursor, limit }: PageOf,
): Promise<DeployPage> {
  const own = eq(deployTable.releaseId, release.id)
  const after = cursor
    ? sql`(${deployTable.deployedAt}, ${deployTable.id}) < (${cursor.value}::timestamp, ${cursor.id}::uuid)`
    : undefined
  const [rows, [total]] = await Promise.all([
    db
      .select()
      .from(deployTable)
      .where(and(own, after))
      .orderBy(desc(deployTable.deployedAt), desc(deployTable.id))
      .limit(limit + 1),
    db.select({ value: count() }).from(deployTable).where(own),
  ])
  const page = rows.slice(0, limit)
  const last = page.at(-1)
  return {
    deploys: page.map((deploy) => ({
      ...deploy,
      version: release.version,
      isActive:
        byEnvironment.get(pairKey(release.projectId, deploy.environment))?.deployId === deploy.id,
      isThisRelease: true,
    })),
    nextCursor:
      rows.length > limit && last ? encodeCursor(last.deployedAt.toISOString(), last.id) : null,
    total: total?.value ?? 0,
  }
}

/** The rest of a release's deploys. `undefined`: no such release; `null`: not our cursor. */
export const getReleaseDeploys = async (
  query: ReleaseDeploysQuery,
): Promise<DeployPage | null | undefined> => {
  const cursor = cursorOf(query.cursor, 'date')
  if (cursor === null) return null
  const found = await findRelease(query)
  if (!found) return undefined
  return releaseDeployPageOf(found.release, await releaseCurrentsOf([query.projectId]), {
    cursor,
    limit: query.limit,
  })
}
