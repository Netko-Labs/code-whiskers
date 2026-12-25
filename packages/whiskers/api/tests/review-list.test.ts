import { describe, expect, mock, test } from 'bun:test'

const REVIEWS = ['pending', 'running', 'completed', 'failed', 'superseded'].map((status) => ({
  status,
}))

// Bun keeps a module mock for the rest of the process: spread the real module.
const realService = await import('@code-whiskers/whiskers-service')
mock.module('@code-whiskers/whiskers-service', () => ({
  ...realService,
  getReviews: async () => REVIEWS,
  getLastReviews: async (statuses: string[]) => statuses.map((status) => ({ status })),
  getPullRequestReviews: async () => ({ pushes: REVIEWS, findings: [] }),
}))

const { reviewRoutes } = await import('../src/routes/reviews')

const statusesIn = async (path: string, list = 'reviews') => {
  const response = await reviewRoutes.handle(new Request(`http://whiskers.test/v1/${list}${path}`))
  const body = await response.json()
  return (body.pushes ?? body).map(({ status }: { status: string }) => status)
}

describe.each([
  ['the list', ''],
  ['the pushes of a pull request', `/${crypto.randomUUID()}/pull-request`],
])('%s', (_, path) => {
  test('a tab opened before a status existed never gets it, as it would drop the whole list', async () => {
    expect(await statusesIn(path)).toEqual(['pending', 'running', 'completed', 'failed'])
  })

  test('a reader gets the statuses it names, also when it knows more than this worker', async () => {
    expect(await statusesIn(`${path}?status=completed,superseded,postponed`)).toEqual([
      'completed',
      'superseded',
    ])
  })
})

test('the last review of a repository is one the reader can take too', async () => {
  expect(await statusesIn('', 'repositories')).toEqual([
    'pending',
    'running',
    'completed',
    'failed',
  ])
  expect(await statusesIn('?status=completed', 'repositories')).toEqual(['completed'])
})
