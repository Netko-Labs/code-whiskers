import { describe, expect, test } from 'bun:test'
import type { ReactNode } from 'react'
import { ResponseError } from '@/integrations/observability'
import { whiskersProjectQuery, whiskersProjectSchema } from '@/integrations/whiskers'
import { failRead } from '@/shared/fail-read'
import { renderPage } from '@/shared/render-page'
import { ProjectPage } from './project-page'
import { ProjectSetupPage } from './project-setup'

const PAGES: [string, ReactNode][] = [
  ['the project page', <ProjectPage key="page" projectId="7" />],
  ['its setup', <ProjectSetupPage key="setup" projectId="7" search={{}} />],
]

const failWith = (page: ReactNode, status: number) =>
  renderPage(page, {
    seed: (queryClient) =>
      failRead(
        queryClient,
        whiskersProjectQuery('7').queryKey,
        new ResponseError(`whiskers responded ${status}`, status),
      ),
  })

describe('a project that sent more than it may', () => {
  const render = (refusedToday?: object | null) =>
    renderPage(<ProjectPage projectId="7" />, {
      seed: (queryClient) =>
        queryClient.setQueryData(
          whiskersProjectQuery('7').queryKey,
          whiskersProjectSchema.parse({
            id: '7',
            name: 'web',
            createdAt: '2026-12-25',
            refusedToday,
          }),
        ),
    })

  test('says so where it says what arrives, and leads to the limit', async () => {
    const html = await render({
      errors: 1_240,
      telemetry: 0,
      perMinute: { errors: 600, telemetry: 30_000 },
    })
    expect(html).toContain('1,240 requests were turned away today')
    expect(html).toContain('href="/console/settings/general#limits"')
  })

  test.each([null, undefined])('and nothing where nothing was: %p', async (refusedToday) => {
    expect(await render(refusedToday)).not.toMatch(/turned away|#limits/)
  })
})

describe('a project that cannot be shown', () => {
  test.each(PAGES)('%s offers a retry after an outage, never a new project', async (_, page) => {
    const html = await failWith(page, 502)
    expect(html).toContain('The project did not load')
    expect(html).toContain('Try again')
    expect(html).not.toMatch(/not found|deleted|New project/)
  })

  test.each(PAGES)('%s says a deleted one is gone, and leads to the others', async (_, page) => {
    const html = await failWith(page, 404)
    expect(html).toContain('Project not found')
    expect(html).toContain('href="/console/projects"')
    expect(html).not.toContain('Try again')
  })
})
