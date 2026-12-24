import { afterAll, afterEach, beforeEach, describe, expect, spyOn, test } from 'bun:test'
import { studioEnvConfig } from '@code-whiskers/studio-config'
import { account, organizationMember, user } from '@code-whiskers/studio-domain'
import { db } from '@code-whiskers/studio-repository'
import { emptyTestDatabase } from '@code-whiskers/test-db'
import { recheckStaleMembers } from '../src/membership-sweep'
import { saveGithubSnapshot } from '../src/mutations'
import { hasInstanceAccess } from '../src/queries'

const NETKO = {
  installationId: 1,
  accountId: 900,
  login: 'netko',
  name: null,
  avatarUrl: null,
  accountType: 'Organization' as const,
}
const NOTHING = {
  organizations: [],
  repositories: [],
  installed: [],
  unreadInstallationIds: [],
}
const MEMBER = { ...NOTHING, organizations: [NETKO] }

const fetched = spyOn(globalThis, 'fetch')
const workerAnswers = (byAccount: Record<number, object | number>) =>
  fetched.mockImplementation((async (input: URL) => {
    const answer = byAccount[Number(input.searchParams.get('account'))] ?? NOTHING
    return typeof answer === 'number'
      ? new Response('down', { status: answer })
      : Response.json(answer)
  }) as typeof fetch)

const JUAN = 101
const FORMER = 102

const YESTERDAY = new Date(Date.now() - 25 * 60 * 60_000)

beforeEach(async () => {
  studioEnvConfig.whiskers.internalToken = 'test-token'
  await emptyTestDatabase(db)
  for (const [id, githubId] of [
    ['juan', JUAN],
    ['former', FORMER],
  ] as const) {
    await db.insert(user).values({ id, name: id, email: `${id}@netko.test`, githubLogin: 'taken' })
    await db
      .insert(account)
      .values({ id, userId: id, providerId: 'github', accountId: String(githubId) })
    await saveGithubSnapshot(id, MEMBER)
  }
  await db.update(organizationMember).set({ syncedAt: YESTERDAY })
})

afterEach(() => fetched.mockReset())
afterAll(() => fetched.mockRestore())

describe('recheckStaleMembers', () => {
  test('someone GitHub no longer vouches for loses access; the rest are good for a day', async () => {
    workerAnswers({ [JUAN]: MEMBER, [FORMER]: NOTHING })
    expect(await recheckStaleMembers()).toBe(2)
    expect(await hasInstanceAccess('juan')).toBe(true)
    expect(await hasInstanceAccess('former')).toBe(false)

    fetched.mockClear()
    expect(await recheckStaleMembers()).toBe(0)
    expect(fetched).not.toHaveBeenCalled()
  })

  test('an outage, or an installation GitHub would not answer for, changes nothing', async () => {
    workerAnswers({ [JUAN]: 502, [FORMER]: { ...NOTHING, unreadInstallationIds: [1] } })
    expect(await recheckStaleMembers()).toBe(1)
    expect(await hasInstanceAccess('juan')).toBe(true)
    expect(await hasInstanceAccess('former')).toBe(true)
  })
})
