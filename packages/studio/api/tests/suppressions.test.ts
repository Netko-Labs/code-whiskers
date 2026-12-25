import { expect, mock, test } from 'bun:test'
import { studioEnvConfig } from '@code-whiskers/studio-config'

studioEnvConfig.whiskers.internalToken = 'internal-test-token'

const LAST = '2026-12-24T10:00:00.000001_0b9d2b64-5b53-4a3f-9d3c-2a4f2f0e6a11'
const dismissal = (title: string) => ({
  itemKind: 'finding',
  itemRef: `src/cart.ts:${title}`,
  status: 'dismissed',
  note: null,
})

const realService = await import('@code-whiskers/studio-service')
mock.module('@code-whiskers/studio-service', () => ({
  ...realService,
  getSuppressions: async (_scope: string, after?: string) =>
    after === LAST
      ? { suppressions: [dismissal('Older')], next: null }
      : { suppressions: [dismissal('Newest')], next: LAST },
}))

const { internalRoutes } = await import('../src/routes/internal')

const ask = async (query: string, token = 'internal-test-token') =>
  await internalRoutes.handle(
    new Request(`http://studio.test/internal/suppressions?${query}`, {
      headers: { authorization: `Bearer ${token}` },
    }),
  )

test('the dismissals of a repository name what asks for the rest of them', async () => {
  const first = await ask('scope=netko/api')
  expect(await first.json()).toEqual([dismissal('Newest')])
  expect(first.headers.get('x-suppressions-next')).toBe(LAST)
  expect(first.headers.get('x-suppressions-truncated')).toBe('true')

  const rest = await ask(`scope=netko/api&after=${LAST}`)
  expect(await rest.json()).toEqual([dismissal('Older')])
  expect(rest.headers.get('x-suppressions-next')).toBeNull()
  expect(rest.headers.get('x-suppressions-truncated')).toBeNull()
})

test('are only for whiskers, for a repository, and from a place in its list', async () => {
  expect((await ask('scope=netko/api', 'nope')).status).toBe(401)
  expect((await ask('')).status).toBe(422)
  expect((await ask('scope=netko/api&after=yesterday')).status).toBe(422)
})
