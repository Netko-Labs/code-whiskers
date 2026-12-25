import {
  type DeployBody,
  deployTable,
  type Project,
  projectTable,
  releaseTable,
} from '@code-whiskers/whiskers-domain'
import { db, type Transaction } from '@code-whiskers/whiskers-repository'
import { eq, sql } from 'drizzle-orm'
import { announce } from '../../realtime'
import { syncReleaseCommits } from '../../releases'
import { whoseName } from '../../renames'
import type { DeployOutcome, DeployRefusal } from './types'

const UNHEARD = {
  unsaid: { status: 503, why: 'GitHub did not say' },
  crowded: { status: 429, why: 'GitHub is not asked so often' },
} as const

/**
 * Why a report is not taken. Client keys ship in browser bundles, so none may point the GitHub App
 * at another repository than the project's: a name that is not the link's own counts only if GitHub
 * says that it is the same one, as after a rename.
 */
async function refusalOf(
  project: Project,
  named: string | undefined,
): Promise<DeployRefusal | null> {
  const { repository } = project
  if (!repository || !named || repository.toLowerCase() === named.toLowerCase()) return null
  const word = await whoseName(project, named)
  if (word.is === 'own') return null
  if (word.is === 'another') {
    return { ok: false, status: 422, error: `repository must be ${repository}, the project's own` }
  }
  const { status, why } = UNHEARD[word.is]
  const { waitSeconds } = word
  return {
    ok: false,
    status,
    error: `${why} whether ${named} is ${repository}, the project's own; send this again in ${waitSeconds}s`,
    waitSeconds,
  }
}

/**
 * What the release is kept under: the name the project's link has, whichever one the report used,
 * so that the two go on to the next one together. Until it is stored the link stays where it is.
 */
async function linkedName(tx: Transaction, { id }: Project, named: string): Promise<string> {
  const [project] = await tx
    .select({ repository: projectTable.repository })
    .from(projectTable)
    .where(eq(projectTable.id, id))
    .for('share')
  return project?.repository ?? named
}

/** A time sent without its offset can lie ahead, and would keep that deploy the newest until then. */
function deployTimeOf({ deployedAt }: DeployBody): Date {
  const now = new Date()
  return deployedAt && deployedAt < now ? deployedAt : now
}

/**
 * A deploy names its release, creating it when no event has yet. A new sha or repository drops
 * the release's commits so they are read again for the new range.
 */
export const recordDeploy = async (project: Project, body: DeployBody): Promise<DeployOutcome> => {
  const refusal = await refusalOf(project, body.repository)
  if (refusal) return refusal
  const deployedAt = deployTimeOf(body)
  const commitSha = body.commitSha?.toLowerCase() ?? null

  const { release, deploy } = await db.transaction(async (tx) => {
    const repository = body.repository && (await linkedName(tx, project, body.repository))
    const [release] = await tx
      .insert(releaseTable)
      .values({
        projectId: project.id,
        version: body.version,
        repository,
        commitSha,
        firstSeen: deployedAt,
        lastSeen: deployedAt,
      })
      .onConflictDoUpdate({
        target: [releaseTable.projectId, releaseTable.version],
        set: {
          repository: sql`coalesce(excluded.repository, ${releaseTable.repository})`,
          commitSha: sql`coalesce(excluded.commit_sha, ${releaseTable.commitSha})`,
          firstSeen: sql`least(${releaseTable.firstSeen}, excluded.first_seen)`,
          commitsSyncedAt: sql`case
            when excluded.commit_sha is not null and excluded.commit_sha is distinct from ${releaseTable.commitSha} then null
            when excluded.repository is not null and excluded.repository is distinct from ${releaseTable.repository} then null
            else ${releaseTable.commitsSyncedAt} end`,
        },
      })
      .returning()
    if (!release) throw new Error('release upsert returned nothing')
    const [deploy] = await tx
      .insert(deployTable)
      .values({
        releaseId: release.id,
        environment: body.environment,
        deployedAt,
        url: body.url ?? null,
        name: body.name ?? null,
      })
      .returning({ id: deployTable.id })
    if (!deploy) throw new Error('deploy insert returned nothing')
    return { release, deploy }
  })

  if (!release.commitsSyncedAt) void syncReleaseCommits(release.id, body.repository)
  announce('issues')
  return {
    ok: true,
    releaseId: release.id,
    deployId: deploy.id,
    version: release.version,
    environment: body.environment,
  }
}
