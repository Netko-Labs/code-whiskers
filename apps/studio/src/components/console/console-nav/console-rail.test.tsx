import { describe, expect, test } from 'bun:test'
import { renderPage } from '@/shared/render-page'
import { NAV_GROUPS, NAV_PRIMARY } from '../shared/console-data'
import { ConsoleRail } from './console-rail'
import { navPath } from './lib'

async function litAt(path: string) {
  const html = await renderPage(<ConsoleRail />, { path })
  return [...html.matchAll(/<(?:a|button) [^>]*>/g)]
    .filter(([tag]) => tag.includes('aria-current="page"'))
    .map(([tag]) => tag.match(/aria-label="([^"]*)"/)?.[1])
}

describe('ConsoleRail', () => {
  test('lights one place on every page of the sidebar, More for those without an icon', async () => {
    const pages = [...NAV_PRIMARY, ...NAV_GROUPS.flatMap((group) => group.items)].map(navPath)
    for (const page of pages)
      expect([page, await litAt(page)]).toEqual([page, [expect.any(String)]])

    expect(await litAt('/console/regressions')).toEqual(['Issues'])
    expect(await litAt('/console/alerts/activity')).toEqual(['More'])
    expect(await litAt('/console/projects/7')).toEqual(['More'])
  })
})
