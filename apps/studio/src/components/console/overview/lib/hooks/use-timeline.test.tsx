import { expect, test } from 'bun:test'
import { type AlertFiring, alertFiringsQuery } from '@/integrations/alerts-api'
import { organizationsQuery } from '@/integrations/studio-api'
import { type WhiskersOverview, whiskersProjectsQuery } from '@/integrations/whiskers'
import { renderPage } from '@/shared/render-page'
import { useTimeline } from './use-timeline'

const NOW = new Date('2026-12-20T00:30:00Z')
const OVERVIEW = { series: [{ bucket: new Date('2026-12-20T00:00:00Z') }] } as WhiskersOverview
const firings = (count: number) => Array(count).fill({ createdAt: NOW }) as AlertFiring[]

/** The alerts lane, with studio's answers for everything, for acme and for one repository. */
async function lane(search: string, isProjectsRead = true, hasOrgs = true): Promise<string> {
  const Lane = () => String(useTimeline(OVERVIEW, []).firings)
  return await renderPage(<Lane />, {
    search,
    seed: (queryClient) => {
      if (isProjectsRead) {
        queryClient.setQueryData(whiskersProjectsQuery().queryKey, [
          { id: '7', name: 'web', repository: 'acme/web' } as never,
        ])
      }
      const web = { repository: 'acme/web', projectIds: ['7'] }
      queryClient.setQueryData(alertFiringsQuery().queryKey, firings(5))
      queryClient.setQueryData(alertFiringsQuery({ organization: 'acme' }).queryKey, firings(3))
      queryClient.setQueryData(alertFiringsQuery(web).queryKey, firings(1))
      queryClient.setQueryData(alertFiringsQuery({ organization: 'hooli' }).queryKey, [])
      if (hasOrgs)
        queryClient.setQueryData(organizationsQuery().queryKey, [{ login: 'acme' } as never])
    },
  })
}

test('the alerts lane counts what Alerts lists for the scope, and never guesses it', async () => {
  expect(await lane('', true, false)).toBe('5')
  expect(await lane('?org=hooli', true, false)).toBe('null')
  expect(await lane('')).toBe('5')
  expect(await lane('?org=acme')).toBe('3')
  expect(await lane('?scope=acme/web')).toBe('1')
  expect(await lane('?scope=acme/web', false)).toBe('null')
  expect(await lane('?org=hooli')).toBe('null')
})
