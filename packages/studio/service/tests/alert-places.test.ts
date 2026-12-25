import { beforeEach, describe, expect, test } from 'bun:test'
import {
  AlertFiringsQuerySchema,
  alertFiring,
  organizationMember,
} from '@code-whiskers/studio-domain'
import { db } from '@code-whiskers/studio-repository'
import { emptyTestDatabase } from '@code-whiskers/test-db'
import { getAlertFiringsForUser } from '../src/alerts'
import { addOrganizations, addRule, MEOW, NETKO } from './support'

const HOUR_MS = 3_600_000

type Fired = Partial<typeof alertFiring.$inferInsert> & { title: string }

/** Oldest last, an hour apart, each by a rule of its own organization. */
async function fired(installationId: number, firings: Fired[]): Promise<void> {
  const ruleId = await addRule({ installationId })
  await db.insert(alertFiring).values(
    firings.map((firing, index) => ({
      ruleId,
      installationId,
      text: '',
      status: 'delivered' as const,
      createdAt: new Date(Date.now() - index * HOUR_MS),
      ...firing,
    })),
  )
}

const pullRequest = (slug: string) => ({
  title: `Needs changes: ${slug}`,
  subjectKind: 'review' as const,
  url: `https://github.com/${slug.replace('#', '/pull/')}`,
})

async function titlesFor(place: Record<string, string>): Promise<string[]> {
  const firings = await getAlertFiringsForUser('juan', AlertFiringsQuerySchema.parse(place))
  return firings.map(({ title }) => title)
}

/** Juan is in both organizations. */
beforeEach(async () => {
  await emptyTestDatabase(db)
  await addOrganizations()
  await db.insert(organizationMember).values({ installationId: MEOW, userId: 'juan' })
})

test('a loud organization takes no room from the quiet one that is asked for', async () => {
  await fired(
    NETKO,
    Array.from({ length: 3 }, (_, index) => ({ title: `Netko ${index}` })),
  )
  await fired(MEOW, [{ title: 'Meow', createdAt: new Date(Date.now() - 99 * HOUR_MS) }])

  expect(await titlesFor({ limit: '3' })).toEqual(['Netko 0', 'Netko 1', 'Netko 2'])
  expect(await titlesFor({ limit: '3', organization: 'MEOW' })).toEqual(['Meow'])
  expect(await titlesFor({ organization: 'netko' })).toHaveLength(3)
  expect(await titlesFor({ organization: 'someone' })).toEqual([])
})

describe('one repository', () => {
  beforeEach(async () => {
    await fired(NETKO, [
      { title: 'New issue in shop', projectId: '7' },
      { title: 'New issue in jobs', projectId: '8' },
      pullRequest('Netko/shop#12'),
      pullRequest('netko/shop-web#3'),
      pullRequest('netko/sh_p#4'),
    ])
  })

  test('has what its projects set off and what a review of it did', async () => {
    expect(await titlesFor({ repository: 'netko/Shop', projectIds: '7,9' })).toEqual([
      'New issue in shop',
      'Needs changes: Netko/shop#12',
    ])
  })

  test('without a project still has its reviews, and never those of a similar name', async () => {
    expect(await titlesFor({ repository: 'netko/shop' })).toEqual(['Needs changes: Netko/shop#12'])
    expect(await titlesFor({ repository: 'netko/sh_p' })).toEqual(['Needs changes: netko/sh_p#4'])
  })

  test('a project nobody linked has only its own', async () => {
    expect(await titlesFor({ projectIds: '8' })).toEqual(['New issue in jobs'])
  })
})

test('whoever is not in the organization still reads nothing of it', async () => {
  await fired(NETKO, [{ title: 'New issue in shop', projectId: '7' }])
  const place = AlertFiringsQuerySchema.parse({ organization: 'netko', projectIds: '7' })
  expect(await getAlertFiringsForUser('ana', place)).toEqual([])
})
