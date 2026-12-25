import { afterEach, beforeEach, describe, expect, mock, test } from 'bun:test'
import { emptyTestDatabase } from '@code-whiskers/test-db'
import { findingTable } from '@code-whiskers/whiskers-domain'
import { db } from '@code-whiskers/whiskers-repository'
import {
  directoryOf,
  getHotspots,
  logPattern,
  ownersOf,
  parseCodeOwners,
} from '../src/queries/insights'
import { fakeGithub } from './support/github'
import { insertReview } from './support/reviews'

describe('where findings concentrate', () => {
  beforeEach(async () => {
    await emptyTestDatabase(db)
    fakeGithub({})
  })
  afterEach(() => mock.restore())

  test.each(['failed', 'superseded', 'running'] as const)(
    'is what the last review that read something says, also when a newer push is %s',
    async (status) => {
      const pull = { owner: 'acme', repo: 'hotspots', prNumber: 1 }
      const createdAt = new Date(Date.now() - 60_000)
      const read = await insertReview({
        ...pull,
        headSha: 'aaaaaaa1',
        status: 'completed',
        createdAt,
      })
      await insertReview({ ...pull, headSha: 'bbbbbbb2', status })
      await db.insert(findingTable).values({
        reviewId: read.id,
        file: 'src/cart/total.ts',
        line: 1,
        severity: 'high',
        category: 'bug',
        title: 'Totals skip the last item',
        body: 'The first item is sliced away.',
      })
      expect(await getHotspots()).toMatchObject([
        { repository: 'acme/hotspots', directory: 'src/cart', findings: 1, high: 1 },
      ])
    },
  )

  test('among as many that held a merge a critical one leads, then the latest', async () => {
    const places = [
      { file: 'src/old/a.ts', severity: 'high' },
      { file: 'src/late/a.ts', severity: 'high' },
      { file: 'src/worst/a.ts', severity: 'critical' },
    ] as const
    for (const [index, { file, severity }] of places.entries()) {
      const { id } = await insertReview({
        owner: 'acme',
        repo: 'hotspots',
        prNumber: index + 1,
        headSha: `aaaaaaa${index}`,
        status: 'completed',
        createdAt: new Date(Date.now() - 60_000 * (places.length - index)),
      })
      await db.insert(findingTable).values({
        reviewId: id,
        file,
        line: 1,
        severity,
        category: 'bug',
        title: `Wrong in ${file}`,
        body: 'It is.',
      })
    }
    expect((await getHotspots()).map(({ directory }) => directory)).toEqual([
      'src/worst',
      'src/late',
      'src/old',
    ])
  })
})

describe('directoryOf', () => {
  test('keeps the first three directory levels', () => {
    expect(directoryOf('apps/studio/src/components/console/x.tsx')).toBe('apps/studio/src')
  })

  test('a shallow file keeps what it has', () => {
    expect(directoryOf('packages/cli/index.ts')).toBe('packages/cli')
  })

  test('a root file sits in the root', () => {
    expect(directoryOf('README.md')).toBe('.')
  })
})

describe('logPattern', () => {
  test('ids, counts and quoted values collapse so the same failure groups', () => {
    const a = logPattern('user 42 failed to pay order 7f3c9a1b2d "gold plan" at 10.5s')
    const b = logPattern('user 97 failed to pay order 0a1b2c3d4e "trial" at 3s')
    expect(a).toBe(b)
    expect(a).toBe('user <n> failed to pay order <hex> <str> at <n>s')
    expect(logPattern('sha256 mismatch on v2')).toBe('sha256 mismatch on v2')
  })

  test('uuids and emails are placeholders too', () => {
    expect(logPattern('lookup 550e8400-e29b-41d4-a716-446655440000 for jo@x.io')).toBe(
      'lookup <uuid> for <email>',
    )
  })
})

describe('one log pattern is one line, however its lines vary', () => {
  test.each([
    ['call req_<hex> failed', 'call req_8f3a9c2e failed', 'call req_0b1d44fa91c2 failed'],
    ['ord_<n> refused', 'ord_7 refused', 'ord_1204 refused'],
    ['no card for cus_<id>', 'no card for cus_NffrFeUfNV2Hib', 'no card for cus_9s6XKzkNRiz8i3'],
    ['pi_live_<id> declined', 'pi_live_3MtwBwLkdIwHu7ix declined', 'pi_live_4a8Kd72mQz declined'],
    ['job <id> gone', 'job 01J8Z3K4M5N6P7Q8R9S0T1V2W3 gone', 'job V1StGXR8_Z5jdHi6B-myT gone'],
    ['at <time>: up', 'at 2026-12-20T15:30:00.123Z: up', 'at 2026-12-21 09:05:11,480: up'],
    ['panic at <hex>', 'panic at 0xc0000005', 'panic at 0x7ffe1234'],
    ['built <hex>', 'built 1a2b3c4', 'built 4bf92f3577b34da6a3ce929d0e0e4736'],
    ['GET /orders/<n>/items <n>ms', 'GET /orders/7/items 3ms', 'GET /orders/88/items 1200ms'],
  ])('%s', (pattern, one, another) => {
    expect([logPattern(one), logPattern(another)]).toEqual([pattern, pattern])
  })

  test('names, versions and apostrophes are not ids', () => {
    for (const line of [
      "can't reach the user's bank",
      'checkout_session_expired in payment-service-worker',
      'getUserByOAuth2Token is deprecated since v2',
      'effaced and defaced',
    ])
      expect(logPattern(line)).toBe(line)
  })
})

describe('code owners', () => {
  const rules = parseCodeOwners(`
# comment
*                 @netko/everyone
apps/studio/      @netko/frontend
/packages/whiskers/ @netko/worker @pejedev
docs              @netko/docs
`)

  test('the last matching line wins, like GitHub', () => {
    expect(ownersOf('apps/studio/src/_', rules)).toEqual(['@netko/frontend'])
    expect(ownersOf('packages/whiskers/service/_', rules)).toEqual(['@netko/worker', '@pejedev'])
    expect(ownersOf('scripts/_', rules)).toEqual(['@netko/everyone'])
  })

  test('an unanchored name matches at any depth', () => {
    expect(ownersOf('apps/studio/docs/_', rules)).toEqual(['@netko/docs'])
  })
})
