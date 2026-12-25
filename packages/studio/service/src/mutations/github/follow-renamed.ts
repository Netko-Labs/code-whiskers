import {
  memoryActivity,
  memoryNote,
  repository,
  triageActivity,
  triageComment,
  triageState,
} from '@code-whiskers/studio-domain'
import { inArray, sql } from 'drizzle-orm'
import { moveAlerts } from '../../alerts'
import type { RepositoryInput, Transaction } from './types'

const slugOf = ({ owner, name }: Pick<RepositoryInput, 'owner' | 'name'>) => `${owner}/${name}`

/** Not through drizzle, which would date every decision of the repository to now. */
async function move(tx: Transaction, from: string, to: string): Promise<void> {
  for (const table of [triageState, triageComment, triageActivity]) {
    await tx.execute(sql`UPDATE ${table} SET scope = ${to} WHERE scope = ${from}`)
  }
  await moveAlerts(tx, from, to)
}

/** By what the history says, not by the notes: a deleted one is only there, to be brought back. */
async function moveNotes(tx: Transaction, { id, installationId }: RepositoryInput): Promise<void> {
  await tx.execute(sql`
    UPDATE ${memoryNote} SET installation_id = ${installationId} WHERE repository_id = ${id}
  `)
  await tx.execute(sql`
    UPDATE ${memoryActivity} SET installation_id = ${installationId}
    WHERE (coalesce(after, before) #>> '{}')::jsonb ->> 'repositoryId' = ${String(id)}
  `)
}

/**
 * What people decided, said and did is kept under `owner/repo`, and an alert about a review leads to
 * a pull request there, so both move when GitHub names a repository otherwise than at the last sync.
 * All of it steps aside first: one repository may have the name another just gave up. Notes know
 * their repository, but are read through the installation that holds it, which is another one once it
 * was given to another account.
 */
export const followRenamed = async (
  tx: Transaction,
  repositories: RepositoryInput[],
): Promise<void> => {
  const known = await tx
    .select({
      id: repository.id,
      installationId: repository.installationId,
      owner: repository.owner,
      name: repository.name,
    })
    .from(repository)
    .where(
      inArray(
        repository.id,
        repositories.map((row) => row.id),
      ),
    )
  const before = new Map(known.map((row) => [row.id, row]))
  const renamed = repositories.flatMap((row) => {
    const was = before.get(row.id)
    const [from, to] = [was && slugOf(was), slugOf(row)]
    return from && from !== to ? [{ from, to, aside: `repository:${row.id}` }] : []
  })
  for (const { from, aside } of renamed) await move(tx, from, aside)
  for (const { to, aside } of renamed) {
    // A decision somebody left under that name before gives way to the repository's own.
    await tx.execute(sql`
      DELETE FROM ${triageState} AS old USING ${triageState} AS own
      WHERE old.scope = ${to} AND own.scope = ${aside}
        AND old.item_kind = own.item_kind AND old.item_ref = own.item_ref
    `)
    await move(tx, aside, to)
  }
  for (const row of repositories) {
    const was = before.get(row.id)
    if (was && was.installationId !== row.installationId) await moveNotes(tx, row)
  }
}
