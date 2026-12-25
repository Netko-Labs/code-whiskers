import {
  memoryActivity,
  memoryNote,
  organization,
  repository,
  triageActivity,
  triageComment,
  triageState,
} from '@code-whiskers/studio-domain'
import { inArray, sql } from 'drizzle-orm'
import { moveAlerts } from '../../alerts'
import { asNames, type Rename } from '../../shared'
import { moveAccountViews, moveRepositoryViews } from './move-views'
import type { NamedRepository, OrganizationInput, RepositoryInput, Transaction } from './types'

export const slugOf = ({ owner, name }: Pick<RepositoryInput, 'owner' | 'name'>) =>
  `${owner}/${name}`

/** Not through drizzle, which would date every decision of the repository to now. */
const move = async (
  tx: Transaction,
  table: typeof triageState | typeof triageComment | typeof triageActivity,
  renames: Rename[],
): Promise<void> =>
  void (await tx.execute(sql`
    UPDATE ${table} SET scope = names.now FROM ${asNames(renames)} WHERE scope = names.before
  `))

/**
 * An item has one decision under a name, so these step aside first: one repository may have the name
 * another just gave up. What somebody left there before gives way to the repository's own.
 */
async function moveDecisions(tx: Transaction, renames: (Rename & { id: number })[]): Promise<void> {
  const asideOf = (id: number) => `repository:${id}`
  const back = renames.map(({ id, to }) => ({ from: asideOf(id), to }))
  await move(
    tx,
    triageState,
    renames.map(({ id, from }) => ({ from, to: asideOf(id) })),
  )
  await tx.execute(sql`
    DELETE FROM ${triageState} AS old USING ${triageState} AS own, ${asNames(back)}
    WHERE old.scope = names.now AND own.scope = names.before
      AND old.item_kind = own.item_kind AND old.item_ref = own.item_ref
  `)
  await move(tx, triageState, back)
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

/** Before the new logins are written. True when there is one. */
export const followLogins = async (
  tx: Transaction,
  accounts: Pick<OrganizationInput, 'accountId' | 'login'>[],
): Promise<boolean> => {
  const known = await tx
    .select({ accountId: organization.accountId, login: organization.login })
    .from(organization)
  const renamed = accounts.flatMap(({ accountId, login }) =>
    known
      .filter((was) => was.accountId !== null && was.accountId === accountId && was.login !== login)
      .map((was) => ({ from: was.login, to: login })),
  )
  await moveAccountViews(tx, renamed)
  return renamed.length > 0
}

/**
 * What people decided, said and did is kept under `owner/repo`, an alert about a review leads to a
 * pull request there, and a saved query may look at nothing else, so all of it moves when GitHub
 * names a repository otherwise than we do. A renamed account may have a thousand of them, and every
 * sync waits for this: so it is one statement for all. Notes know their repository, but are read
 * through the installation that holds it, which is another one once it was given to another account.
 */
export const followRenamed = async (
  tx: Transaction,
  repositories: NamedRepository[],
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
    const to = slugOf(row)
    const from = [was && slugOf(was), row.was].find((name) => name && name !== to)
    return from ? [{ id: row.id, from, to }] : []
  })
  if (renamed.length > 0) {
    await moveRepositoryViews(tx, renamed)
    await moveAlerts(tx, renamed)
    await moveDecisions(tx, renamed)
    await move(tx, triageComment, renamed)
    await move(tx, triageActivity, renamed)
  }
  for (const row of repositories) {
    const was = before.get(row.id)
    if (was && was.installationId !== row.installationId) await moveNotes(tx, row)
  }
}
