import { describe, expect, test } from 'bun:test'
import type { QueryClient } from '@tanstack/react-query'
import {
  type WhiskersProject,
  whiskersProjectsQuery,
  whiskersReleasePagesQuery,
} from '@/integrations/whiskers'
import { failRead } from '@/shared/fail-read'
import { renderPage, wordsOf } from '@/shared/render-page'
import type { ReleaseListSearch, ReleaseListState } from './lib'
import { ReleaseList } from './release-list'
import { ReleaseListRows } from './release-list-rows'

const PROJECTS = [
  { id: '7', name: 'checkout-api', repository: 'acme/checkout', keys: [] },
] as unknown as WhiskersProject[]

/** The worker has no release to show, whatever is asked. */
function answerNothing(queryClient: QueryClient, search: ReleaseListSearch, ids: string[][]) {
  for (const projectIds of ids) {
    queryClient.setQueryData(
      whiskersReleasePagesQuery({ projectIds, q: search.q, isOpenOnly: false }).queryKey,
      {
        pages: [{ releases: [], nextCursor: null, total: 0, environments: [] }],
        pageParams: [null],
      },
    )
  }
}

const render = (scope: string, search: ReleaseListSearch = {}, isKnown = true) =>
  renderPage(<ReleaseList search={search} />, {
    search: `?scope=${scope}`,
    seed: (queryClient) => {
      answerNothing(queryClient, search, [[], ['7'], ['9']])
      if (isKnown) queryClient.setQueryData(whiskersProjectsQuery().queryKey, PROJECTS)
      else failRead(queryClient, whiskersProjectsQuery().queryKey)
    },
  })

describe('releases in a scope', () => {
  test('are not called none while the projects of the repository did not load', async () => {
    const html = await render('acme/checkout', {}, false)
    expect(html).toContain('Releases did not load')
    expect(html).toContain('Try again')
    expect(html).not.toContain('No releases yet')
  })

  test('a repository without a project is named, with the way out of it', async () => {
    for (const search of [{}, { q: 'web@1' }]) {
      const html = await render('acme/pricing', search)
      expect(html).toContain('No project for acme/pricing')
      expect(html).toContain('Show all repositories')
      expect(html).not.toContain('No releases yet')
    }
  })

  test('a deleted project is not mistaken for one that never released', async () => {
    const html = await render('project:9')
    expect(html).toContain('Project 9 not found')
    expect(html).toContain('Show all repositories')
  })

  test('a linked repository without releases is told how its project reports one', async () => {
    const html = await render('acme/checkout')
    expect(html).toContain('No releases yet')
    expect(html).toContain('report each deploy to checkout-api from CI')
  })

  test('nothing to filter offers the scope alone; a filter that found nothing stays', async () => {
    const search = 'placeholder="Version or commit…"'
    expect(await render('acme/checkout')).not.toContain(search)
    expect(await render('acme/checkout', { q: 'web@1' })).toContain(search)
  })
})

test('the count is of every event, and only the bars are of the last two weeks', async () => {
  const release = {
    id: 'r1',
    projectId: '7',
    release: 'web@1.0.0',
    events: 12_345,
    trend: Array(14).fill(0),
    environments: [],
    firstSeen: new Date(0),
  }
  const list = { releases: [release], projects: [], total: 1, hasMore: false, isStale: false }
  const html = await renderPage(<ReleaseListRows list={list as unknown as ReleaseListState} />)
  expect(wordsOf(html)).toMatch(/\n14 days\nEvents\n/)
  expect(wordsOf(html)).toContain('\n12,345\n')
  expect(html).toContain('aria-label="12,345 events in all, the last two weeks by day"')
})

test('an environment narrows the list and not its numbers, which the end of it says', async () => {
  const endOf = async (isOfEnvironment: boolean) => {
    const list = { releases: [], projects: [], total: 0, hasMore: false, isOfEnvironment }
    return renderPage(<ReleaseListRows list={list as unknown as ReleaseListState} />)
  }
  const whole = 'The numbers are of the whole release, in every environment.'
  expect(await endOf(true)).toContain(whole)
  expect(await endOf(false)).not.toContain(whole)
})

test('waiting for the next answer leaves the rows alone, or every one of them would enter again', async () => {
  const listTag = async (isStale: boolean) => {
    const list = { releases: [], projects: [], total: 0, hasMore: false, isStale }
    const html = await renderPage(<ReleaseListRows list={list as unknown as ReleaseListState} />)
    return html.match(/<div role="list"[^>]*>/)?.[0]
  }
  expect(await listTag(true)).toContain('stagger')
  expect(await listTag(true)).toBe(await listTag(false))
})
