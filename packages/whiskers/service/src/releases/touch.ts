import { releaseTable } from '@code-whiskers/whiskers-domain'
import { db } from '@code-whiskers/whiskers-repository'
import { sql } from 'drizzle-orm'
import { createTouch } from '../shared/touch'
import { RELEASE_TOUCH_INTERVAL_MS } from './constants'
import { syncReleaseCommits } from './sync'
import { pairKey } from './utils'

const touch = createTouch(RELEASE_TOUCH_INTERVAL_MS)

/** Creates the release on first sight, else moves `last_seen`; true when the row is new. */
async function upsertSeenRelease(
  projectId: string,
  version: string,
  seenAt: Date,
): Promise<{ id: string; isNew: boolean } | undefined> {
  const [row] = await db
    .insert(releaseTable)
    .values({ projectId, version, firstSeen: seenAt, lastSeen: seenAt })
    .onConflictDoUpdate({
      target: [releaseTable.projectId, releaseTable.version],
      set: { lastSeen: sql`greatest(${releaseTable.lastSeen}, excluded.last_seen)` },
    })
    .returning({ id: releaseTable.id, isNew: sql<boolean>`(xmax = 0)` })
  return row
}

/** From ingest, never on the event's path. */
export function touchRelease(projectId: string, version: string, seenAt: Date): void {
  touch(pairKey(projectId, version), async () => {
    const row = await upsertSeenRelease(projectId, version, seenAt)
    if (row?.isNew) void syncReleaseCommits(row.id)
  })
}
