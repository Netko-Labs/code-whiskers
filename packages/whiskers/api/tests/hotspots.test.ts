import { beforeEach, describe, expect, mock, test } from 'bun:test'

const asked: unknown[] = []

// Bun keeps a module mock for the rest of the process: spread the real module.
const realService = await import('@code-whiskers/whiskers-service')
mock.module('@code-whiskers/whiskers-service', () => ({
  ...realService,
  getHotspotFindings: async (place: object) => {
    asked.push(place)
    return { ...place, total: 0, pullRequests: [] }
  },
}))

const { insightRoutes } = await import('../src/routes/insights')

const get = (search: Record<string, string>) =>
  insightRoutes.handle(
    new Request(`http://whiskers.test/v1/hotspots/findings?${new URLSearchParams(search)}`),
  )

beforeEach(() => {
  asked.length = 0
})

describe('GET /v1/hotspots/findings', () => {
  test('answers for one directory of one repository', async () => {
    const place = { repository: 'acme/shop', directory: 'src/cart' }
    const response = await get(place)
    expect(response.status).toBe(200)
    expect(await response.json()).toEqual({ ...place, total: 0, pullRequests: [] })
    expect(asked).toEqual([place])
  })

  test('refuses half a place', async () => {
    for (const search of [
      { repository: 'acme/shop' },
      { repository: 'shop', directory: 'src' },
      { repository: 'acme/shop', directory: ' ' },
    ]) {
      expect((await get(search as Record<string, string>)).status).toBe(422)
    }
    expect(asked).toEqual([])
  })
})
