import { describe, expect, test } from 'bun:test'
import type { QueryClient } from '@tanstack/react-query'
import type { ReactNode } from 'react'
import {
  REVIEW_LIST_LIMIT,
  whiskersHotspotListSchema,
  whiskersHotspotsQuery,
  whiskersIssuesQuery,
  whiskersProjectsQuery,
  whiskersReleasePageSchema,
  whiskersReleasePagesQuery,
  whiskersReviewListSchema,
  whiskersReviewsQuery,
} from '@/integrations/whiskers'
import { renderPage } from '@/shared/render-page'
import { CodebaseMapPage, PullRequestsPage } from './code-review'
import { IssueListPage } from './issues'
import { OverviewView } from './overview'
import { ReleaseList } from './releases'
import { LogsExplorer, ServicesPage, TracesPage } from './telemetry'

const AT = '2026-12-23T12:00:00Z'

/** One project linked to one repository, with something on every page. */
function seed(queryClient: QueryClient) {
  queryClient.setQueryData(whiskersProjectsQuery().queryKey, [
    { id: '7', name: 'checkout-api', repository: 'acme/checkout', keys: [] } as never,
  ])
  queryClient.setQueryData(
    whiskersReviewsQuery().queryKey,
    whiskersReviewListSchema.parse([
      {
        id: 'r1',
        owner: 'acme',
        repo: 'checkout',
        prNumber: 12,
        headSha: 'abc',
        status: 'completed',
        verdict: 'approve',
        summary: null,
        model: null,
        createdAt: AT,
        completedAt: AT,
      },
    ]),
  )
  queryClient.setQueryData(
    whiskersHotspotsQuery().queryKey,
    whiskersHotspotListSchema.parse([
      {
        repository: 'acme/checkout',
        directory: 'src',
        owners: [],
        findings: 1,
        critical: 1,
        high: 0,
        medium: 0,
        low: 0,
        pullRequests: 1,
        lastSeen: AT,
      },
    ]),
  )
  const release = {
    id: '1',
    projectId: '7',
    release: 'checkout@1.0.0',
    environment: null,
    firstSeen: AT,
    lastSeen: AT,
    events: 1,
    issues: 1,
    newIssues: 1,
  }
  for (const projectIds of [['7'], [], ['99']]) {
    const releases = projectIds[0] === '7' ? [release] : []
    const answer = { releases, nextCursor: null, total: releases.length, environments: [] }
    queryClient.setQueryData(
      whiskersReleasePagesQuery({ projectIds, isOpenOnly: false }).queryKey,
      { pages: [whiskersReleasePageSchema.parse(answer)], pageParams: [null] },
    )
  }
  for (const projectIds of [[], ['99']]) {
    for (const isRegressed of [undefined, true]) {
      queryClient.setQueryData(
        whiskersIssuesQuery({ projectIds, status: 'unresolved', sort: 'last_seen', isRegressed })
          .queryKey,
        { pages: [{ issues: [], nextCursor: null, total: 0 }], pageParams: [null] },
      )
    }
  }
}

const PAGES: [string, ReactNode][] = [
  ['issues', <IssueListPage key="issues" kind="issues" search={{}} />],
  ['regressions', <IssueListPage key="regressions" kind="regressions" search={{}} />],
  ['pull requests', <PullRequestsPage key="prs" search={{}} />],
  ['the codebase map', <CodebaseMapPage key="map" />],
  ['releases', <ReleaseList key="releases" search={{}} />],
  ['live logs', <LogsExplorer key="logs" search={{}} />],
  ['traces', <TracesPage key="traces" search={{}} />],
  ['services', <ServicesPage key="services" search={{}} />],
]

describe('a page the console scope narrows', () => {
  test.each(PAGES)('%s names the scope that is on', async (_, page) => {
    const html = await renderPage(page, { search: '?scope=project:7', seed })
    expect(html).toContain('checkout-api')
    expect(html).not.toContain('All repos')
  })

  test.each(PAGES)('%s says the scope is why it is empty, and leaves it', async (_, page) => {
    const html = await renderPage(page, { search: '?scope=acme/pricing', seed })
    const titles = [...html.matchAll(/<h2[^>]*>([^<]*)<\/h2>/g)].map(([, title]) => title)
    expect(titles.at(-1)).toContain('pricing')
    expect(html).toContain('Show all repositories')
  })

  test('pull requests claim nothing about a repository whose reviews may be older than the list', async () => {
    const html = await renderPage(<PullRequestsPage search={{}} />, {
      search: '?scope=acme/pricing',
      seed: (queryClient) => {
        seed(queryClient)
        queryClient.setQueryData(whiskersReviewsQuery().queryKey, (reviews = []) =>
          reviews.flatMap((review) =>
            Array.from({ length: REVIEW_LIST_LIMIT }, (_, at) => ({ ...review, id: `r${at}` })),
          ),
        )
      },
    })
    expect(html).toContain('No recent reviews in pricing')
    expect(html).toContain('older pull requests are not listed')
    expect(html).toContain('Show all repositories')
  })

  test.each(PAGES)('%s says a deleted project is gone, instead of quiet', async (_, page) => {
    const html = await renderPage(page, { search: '?scope=project:99', seed })
    expect(html).toContain('Project 99 not found')
    expect(html).toContain('Show all repositories')
  })

  test('the overview does too, but a repository without a project keeps its reviews', async () => {
    const page = <OverviewView range="24h" />
    expect(await renderPage(page, { search: '?scope=project:99', seed })).toContain('not found')
    const html = await renderPage(page, { search: '?scope=acme/pricing', seed })
    expect(html).toContain('pricing')
    expect(html).not.toContain('No project for')
  })
})
