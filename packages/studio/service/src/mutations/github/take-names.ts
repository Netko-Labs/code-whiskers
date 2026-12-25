import { type AccountNames, organization, repository } from '@code-whiskers/studio-domain'
import { db } from '@code-whiskers/studio-repository'
import { and, eq, inArray, isNull } from 'drizzle-orm'
import { realtimeBus, SYNC_TOPICS } from '../../realtime'
import { lockApprovals } from '../installation'
import { followLogins, followRenamed, slugOf } from './follow-renamed'

/**
 * The worker came upon names that GitHub gave anew. What studio knows by its id takes them, and what
 * people decided, wrote and saved goes along. A repository or an account it does not know is for a
 * sync to bring, which also says who may see it; what was decided there goes along all the same.
 */
export const takeNames = async (accounts: AccountNames[]): Promise<void> => {
  if (accounts.length === 0) return
  const isNews = await db.transaction(async (tx) => {
    await lockApprovals(tx)
    const connected = await tx
      .select({ installationId: organization.installationId, accountId: organization.accountId })
      .from(organization)
      .where(
        and(
          inArray(
            organization.accountId,
            accounts.map(({ id }) => id),
          ),
          isNull(organization.uninstalledAt),
        ),
      )
    const rows = await tx.select().from(repository)
    const known = new Map(rows.map((row) => [row.id, row]))
    // What is kept under a name that another one has by now is that one's.
    const holders = new Map(rows.map((row) => [slugOf(row), row.id]))
    const renamed = accounts.flatMap(({ id: accountId, login, repositories }) => {
      const homes = connected.filter((one) => one.accountId === accountId)
      return repositories.flatMap(({ id, name, was: former }) => {
        const row = known.get(id)
        const was = former && (holders.get(former) ?? id) === id ? former : undefined
        const home = homes.find((one) => one.installationId === row?.installationId) ?? homes[0]
        if (!home || !(row || was)) return []
        const { installationId } = home
        const isSame = row?.installationId === installationId && slugOf(row) === `${login}/${name}`
        return isSame && !was ? [] : [{ id, installationId, owner: login, name, was }]
      })
    })
    const logins = accounts.map(({ id, login }) => ({ accountId: id, login }))
    const isRenamed = await followLogins(tx, logins)
    for (const { accountId, login } of logins) {
      await tx.update(organization).set({ login }).where(eq(organization.accountId, accountId))
    }
    await followRenamed(tx, renamed)
    for (const { id, installationId, owner, name } of renamed) {
      await tx.update(repository).set({ installationId, owner, name }).where(eq(repository.id, id))
    }
    return isRenamed || renamed.length > 0
  })
  if (isNews) realtimeBus.publish(SYNC_TOPICS)
}
