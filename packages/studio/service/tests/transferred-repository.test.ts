import { beforeEach, expect, test } from 'bun:test'
import { db } from '@code-whiskers/studio-repository'
import { emptyTestDatabase } from '@code-whiskers/test-db'
import {
  decideInstallation,
  deleteMemoryNote,
  learnMemoryNote,
  saveGithubSnapshot,
  undoMemoryActivity,
} from '../src/mutations'
import { getMemoryForRepository } from '../src/queries'
import { type Installed, NETKO, PERSONAL, signsIn } from './support/installed'

/** GitHub names one repository, and says which of the two accounts holds it. */
const heldBy = ({ id, login }: Installed) =>
  saveGithubSnapshot('juan', {
    organizations: [NETKO, PERSONAL].map((account) => ({
      installationId: account.id,
      accountId: account.accountId,
      login: account.login,
      accountType: account.type,
    })),
    repositories: [{ id: 10, installationId: id, owner: login, name: 'shop' }],
    installed: [],
    unreadInstallationIds: [],
  })

const learn = (body: string) =>
  learnMemoryNote({
    repo: 'juan/shop',
    kind: 'dont_flag',
    body,
    paths: [],
    source: 'review',
    actor: 'juan',
  })

beforeEach(async () => {
  await emptyTestDatabase(db)
  await signsIn('juan', NETKO, PERSONAL)
  await decideInstallation('juan', PERSONAL.id, true)
})

test('a repository given to another account keeps what the reviewer learned about it', async () => {
  await heldBy(PERSONAL)
  await learn('Totals are in cents.')
  const mistaken = await learn('Prices may be negative.')
  const deleted = await deleteMemoryNote('juan', mistaken?.id ?? '')

  await heldBy(NETKO)
  const read = async () => (await getMemoryForRepository('netko/shop')).map(({ body }) => body)
  expect(await read()).toEqual(['Totals are in cents.'])
  const undone = await undoMemoryActivity('juan', deleted?.activityId ?? '')
  expect(undone.outcome).toBe('done')
  expect((await read()).toSorted()).toEqual(['Prices may be negative.', 'Totals are in cents.'])
})
