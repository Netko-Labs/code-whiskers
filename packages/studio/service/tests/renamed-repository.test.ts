import { beforeEach, describe, expect, test } from 'bun:test'
import { triageActivity, triageComment, triageState, user } from '@code-whiskers/studio-domain'
import { db } from '@code-whiskers/studio-repository'
import { emptyTestDatabase } from '@code-whiskers/test-db'
import { saveGithubSnapshot } from '../src/mutations'
import { getSuppressions, getTriageActivity, getTriageForUser } from '../src/queries'

const NETKO = {
  installationId: 1,
  accountId: 900,
  login: 'netko',
  accountType: 'Organization' as const,
}
const LAST_YEAR = new Date(Date.UTC(2025, 5, 1))
const FINDING = { itemKind: 'finding' as const, itemRef: 'src/cart.ts:Totals skip the last item' }
const PULL = { itemKind: 'review' as const, itemRef: '#12' }

/** What GitHub calls each repository now, by its id. */
const sync = (names: Record<number, string>) =>
  saveGithubSnapshot('juan', {
    organizations: [NETKO],
    repositories: Object.entries(names).map(([id, name]) => ({
      id: Number(id),
      installationId: 1,
      owner: 'netko',
      name,
    })),
    installed: [],
    unreadInstallationIds: [],
  })

/** Somebody dismissed a finding there last year, set a pull request aside and said why. */
async function decide(scope: string, note: string) {
  const made = { createdAt: LAST_YEAR }
  await db.insert(triageState).values([
    { scope, ...FINDING, status: 'dismissed', note, updatedAt: LAST_YEAR },
    { scope, ...PULL, status: 'snoozed', note, updatedAt: LAST_YEAR },
  ])
  await db
    .insert(triageComment)
    .values({ scope, ...PULL, authorUserId: 'juan', body: note, ...made })
  await db.insert(triageActivity).values({ scope, ...PULL, kind: 'snoozed', ...made })
}

/** What the console shows and the reviewer is told of the repository under this name. */
async function known(scope: string) {
  const decided = (await getTriageForUser('juan')).filter((decision) => decision.scope === scope)
  const history = await getTriageActivity({ scope, ...PULL })
  const { suppressions } = await getSuppressions(scope)
  return {
    decided: decided.map(({ itemRef, note, updatedAt }) => ({ itemRef, note, updatedAt })),
    history: history.map(({ kind, body }) => body ?? kind),
    told: suppressions.map(({ itemRef, note }) => ({ itemRef, note })),
  }
}
const all = (note: string) => ({
  decided: expect.arrayContaining([
    { itemRef: FINDING.itemRef, note, updatedAt: LAST_YEAR },
    { itemRef: PULL.itemRef, note, updatedAt: LAST_YEAR },
  ]),
  history: expect.arrayContaining(['snoozed', note]),
  told: [{ itemRef: FINDING.itemRef, note }],
})
const NOTHING = { decided: [], history: [], told: [] }

beforeEach(async () => {
  await emptyTestDatabase(db)
  await db.insert(user).values({ id: 'juan', name: 'juan', email: 'juan@netko.test' })
})

describe('decisions, comments and history', () => {
  test('follow a repository to its new name and stay as old as they are', async () => {
    await sync({ 10: 'api' })
    await decide('netko/api', 'on purpose')
    await sync({ 10: 'shop-api' })
    expect(await known('netko/shop-api')).toEqual(all('on purpose'))
    expect(await known('netko/api')).toEqual(NOTHING)
  })

  test('stay with their own repository when one takes the name another gives up', async () => {
    await sync({ 10: 'api', 11: 'api-next' })
    await decide('netko/api', 'said of the old one')
    await decide('netko/api-next', 'said of the new one')
    await sync({ 10: 'api-legacy', 11: 'api' })
    expect(await known('netko/api-legacy')).toEqual(all('said of the old one'))
    expect(await known('netko/api')).toEqual(all('said of the new one'))
    expect(await known('netko/api-next')).toEqual(NOTHING)
  })

  test('win over what was left under the name before', async () => {
    await sync({ 10: 'api' })
    await decide('netko/shop-api', 'said of a repository that is gone')
    await decide('netko/api', 'on purpose')
    await sync({ 10: 'shop-api' })
    expect(await known('netko/shop-api')).toMatchObject({ told: all('on purpose').told })
  })
})
