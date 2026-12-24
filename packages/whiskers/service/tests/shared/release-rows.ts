import { emptyTestDatabase } from '@code-whiskers/test-db'
import {
  deployTable,
  eventTable,
  type Issue,
  issueTable,
  projectTable,
  releaseTable,
} from '@code-whiskers/whiskers-domain'
import { db } from '@code-whiskers/whiskers-repository'
import { inArray, sql } from 'drizzle-orm'

const DAY = 86_400_000
const START = Date.now() - 20 * DAY
export const daysIn = (days: number) => new Date(START + days * DAY)

export async function addRelease(
  version: string,
  firstSeen: Date,
  projectId = 'web',
): Promise<string> {
  const [row] = await db
    .insert(releaseTable)
    .values({ projectId, version, firstSeen, lastSeen: firstSeen })
    .returning({ id: releaseTable.id })
  return row?.id as string
}

/** One statement for all of them: a round trip per row makes a long list slow to set up. */
export async function addIssues(patches: Partial<Issue>[]): Promise<string[]> {
  const rows = await db
    .insert(issueTable)
    .values(
      patches.map((patch) => ({
        projectId: 'web',
        fingerprint: crypto.randomUUID(),
        title: 'Boom',
        eventCount: 1,
        ...patch,
      })),
    )
    .returning({ id: issueTable.id })
  return rows.map(({ id }) => id)
}

export async function addIssue(patch: Partial<Issue> = {}): Promise<string> {
  const [id] = await addIssues([patch])
  return id as string
}

/** One event of each issue, and what ingest keeps of it on the issue. */
export async function addEvents(
  issueIds: string[],
  release: string,
  environment: string | null,
  at: Date,
): Promise<void> {
  await db.insert(eventTable).values(
    issueIds.map((issueId) => ({
      projectId: 'web',
      issueId,
      release,
      environment,
      message: 'Boom',
      payload: {},
      receivedAt: at,
    })),
  )
  await db
    .update(issueTable)
    .set({
      firstRelease: sql`coalesce(${issueTable.firstRelease}, ${release})`,
      lastRelease: release,
    })
    .where(inArray(issueTable.id, issueIds))
}

export const addEvent = (issueId: string, release: string, environment: string | null, at: Date) =>
  addEvents([issueId], release, environment, at)

export const addDeploy = (releaseId: string, environment: string, deployedAt: Date) =>
  db.insert(deployTable).values({ releaseId, environment, deployedAt })

/** A second apart. */
export const addDeploys = (releaseId: string, environment: string, from: Date, count: number) =>
  db.insert(deployTable).values(
    Array.from({ length: count }, (_, index) => ({
      releaseId,
      environment,
      deployedAt: new Date(from.getTime() + index * 1_000),
    })),
  )

/** Two projects and nothing else: `web` with a repository, `api` without. */
export async function startWithTwoProjects(): Promise<void> {
  await emptyTestDatabase(db)
  await db.insert(projectTable).values([
    { id: 'web', name: 'web', repository: 'acme/web' },
    { id: 'api', name: 'api' },
  ])
}
