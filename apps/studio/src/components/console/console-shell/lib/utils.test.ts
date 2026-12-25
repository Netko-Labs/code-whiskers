import { describe, expect, test } from 'bun:test'
import type { AnyRouter } from '@tanstack/react-router'
import { getRouter } from '@/router'
import { fetchPages } from './utils'

/** The console's own router, with every fetch noted and refused. */
function refusingRouter() {
  const asked: string[] = []
  const { routesById } = getRouter()
  const loadRouteChunk: AnyRouter['loadRouteChunk'] = (route) => {
    asked.push(route.id)
    return Promise.reject(new Error('Failed to fetch dynamically imported module'))
  }
  return { asked, router: { routesById, loadRouteChunk } }
}

describe('the pages at hand', () => {
  test('are all of the console, and nothing outside it', () => {
    const { asked, router } = refusingRouter()
    fetchPages(router)
    expect(asked).toContain('/console/triage/$bucket')
    expect(asked).toContain('/console/releases/')
    expect(asked).toContain('/console/settings/github')
    expect(asked.filter((id) => !id.startsWith('/console/'))).toEqual([])
  })

  test('that cannot be fetched now are left for the visit', async () => {
    const { router } = refusingRouter()
    expect(() => fetchPages(router)).not.toThrow()
    await Bun.sleep(0)
  })
})
