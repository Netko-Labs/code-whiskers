import { describe, expect, test } from 'bun:test'
import type { QueryClient } from '@tanstack/react-query'
import type { ReactNode } from 'react'
import { alertFiringsQuery, alertRulesQuery } from '@/integrations/alerts-api'
import {
  integrationsQuery,
  organizationsQuery,
  repositoriesQuery,
  savedQueriesQuery,
} from '@/integrations/studio-api'
import {
  whiskersHotspotListSchema,
  whiskersHotspotsQuery,
  whiskersIssuesQuery,
  whiskersProjectsQuery,
  whiskersPullRequestListSchema,
  whiskersPullRequestsQuery,
  whiskersReleasePageSchema,
  whiskersReleasePagesQuery,
} from '@/integrations/whiskers'
import { failReads } from '@/shared/fail-read'
import { renderPage } from '@/shared/render-page'
import { ActivityPage, DestinationsPage, RulesPage } from './alerts'
import { CodebaseMapPage, PullRequestsPage, RepositoriesPage } from './code-review'
import { IntegrationsPage } from './integrations'
import { IssueListPage } from './issues'
import { OverviewView } from './overview'
import { ReleaseList } from './releases'
import { ruleRow, seedConsole } from './shared/console-fixtures'
import { resolveScope } from './shared/console-scope'
import { LogsExplorer, SavedQueriesPage, ServicesPage, TracesPage } from './telemetry'
import { TriageView } from './triage'

const AT = '2026-12-23T12:00:00Z'

const PULL_REQUEST = {
  repository: 'acme/checkout',
  id: 'p1',
  owner: 'acme',
  repo: 'checkout',
  number: 12,
  title: 'Count the cart in cents',
  author: 'ada',
  baseRef: 'main',
  headRef: 'cents',
  headSha: 'abc',
  state: 'open',
  isDraft: false,
  openedAt: AT,
  updatedAt: AT,
  closedAt: null,
  mergedAt: null,
  latest: null,
  settled: null,
  pushes: 0,
}

const DESTINATION = {
  id: 'd',
  installationId: 1,
  organization: 'acme',
  kind: 'slack',
  name: '#ops',
  urlHost: 'hooks.slack.com',
  lastDeliveredAt: null,
  lastError: null,
}

/** One project linked to one repository, with something on every page. */
function seed(queryClient: QueryClient) {
  queryClient.setQueryData(whiskersProjectsQuery().queryKey, [
    {
      id: '7',
      name: 'checkout-api',
      repository: 'acme/checkout',
      keys: [],
      lastEventAt: null,
    } as never,
  ])
  for (const repository of ['acme/checkout', 'acme/pricing']) {
    const pullRequests = repository === PULL_REQUEST.repository ? [PULL_REQUEST] : []
    const total = pullRequests.length
    const answer = {
      pullRequests,
      nextCursor: null,
      total,
      counts: { open: total, merged: 0, closed: 0 },
    }
    queryClient.setQueryData(whiskersPullRequestsQuery({ state: 'open', repository }).queryKey, {
      pages: [whiskersPullRequestListSchema.parse(answer)],
      pageParams: [null],
    })
  }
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
  queryClient.setQueryData(organizationsQuery().queryKey, [{ login: 'acme' } as never])
  queryClient.setQueryData(alertRulesQuery().queryKey, [ruleRow({ projectIds: ['7'] })])
  queryClient.setQueryData(integrationsQuery().queryKey, [DESTINATION as never])
  for (const place of [
    { projectIds: ['7'], repository: 'acme/checkout' },
    { projectIds: [], repository: 'acme/pricing' },
    { projectIds: ['99'] },
  ]) {
    queryClient.setQueryData(alertFiringsQuery(place).queryKey, [])
  }
}

const PAGES: [string, ReactNode][] = [
  ['issues', <IssueListPage key="issues" kind="issues" search={{}} />],
  ['regressions', <IssueListPage key="regressions" kind="regressions" search={{}} />],
  ['pull requests', <PullRequestsPage key="prs" search={{}} />],
  ['the codebase map', <CodebaseMapPage key="map" search={{}} />],
  ['releases', <ReleaseList key="releases" search={{}} />],
  ['live logs', <LogsExplorer key="logs" search={{}} />],
  ['traces', <TracesPage key="traces" search={{}} />],
  ['services', <ServicesPage key="services" search={{}} />],
  ['alert rules', <RulesPage key="rules" />],
  ['alert activity', <ActivityPage key="activity" search={{}} />],
  ['alert destinations', <DestinationsPage key="destinations" />],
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

  test.each(PAGES)('%s says a deleted project is gone, instead of quiet', async (_, page) => {
    const html = await renderPage(page, { search: '?scope=project:99', seed })
    expect(html).toContain('Project 99 not found')
    expect(html).toContain('Show all repositories')
  })

  test('the overview does too, but a repository without a project keeps its reviews', async () => {
    const page = <OverviewView range="24h" />
    const gone = await renderPage(page, { search: '?scope=project:99', seed })
    expect(gone.match(/(?<=<h1[^>]*>)[^<]+/g)).toEqual(['Project 99 not found'])
    const html = await renderPage(page, { search: '?scope=acme/pricing', seed })
    expect(html).toContain('pricing')
    expect(html).not.toContain('No project for')
  })

  test('an empty inbox names the scope; of a deleted project it is not called quiet', async () => {
    const inboxIn = (value: string) =>
      renderPage(<TriageView bucket="inbox" search={{}} />, {
        search: `?scope=${value}`,
        seed: (queryClient) => {
          seedConsole(queryClient, { scope: resolveScope(value, []) })
          seed(queryClient)
        },
      })
    expect(await inboxIn('acme/pricing')).toContain('Nothing needs you in pricing')
    const gone = await inboxIn('project:99')
    expect(gone).toContain('Project 99 not found')
    expect(gone).toContain('Show all repositories')
    expect(gone).not.toContain('Nothing needs you')
  })

  test.each([
    ['?scope=acme/renamed', 'acme/renamed', 'Show all repositories'],
    ['?org=someone', 'someone', 'Show all organizations'],
  ])('%s is not connected here: that is not a quiet place', async (search, place, wayOut) => {
    const scope = resolveScope(place.includes('/') ? place : null, [], place)
    const readIn = (page: ReactNode, connected: string) =>
      renderPage(page, {
        search,
        seed: (queryClient) => {
          seedConsole(queryClient, { scope })
          seed(queryClient)
          queryClient.setQueryData(repositoriesQuery().queryKey, [
            { owner: connected, name: 'renamed' } as never,
          ])
          queryClient.setQueryData(organizationsQuery().queryKey, [{ login: connected } as never])
        },
      })
    const inbox = <TriageView bucket="inbox" search={{}} />
    const [issues] = PAGES.map(([, page]) => page)
    for (const page of [inbox, issues, <CodebaseMapPage key="map" search={{}} />]) {
      const html = await readIn(page, 'other')
      expect(html).toContain(`${place} not found`)
      expect(html).toContain(wayOut)
      expect(html).not.toContain('Nothing needs you')
    }
    expect(await readIn(inbox, place.split('/')[0] ?? place)).toContain('Nothing needs you')
  })
})

/** What is a whole organization's: it follows the one picked in the sidebar. */
const OWNED: [string, ReactNode][] = [
  ['repositories', <RepositoriesPage key="repositories" search={{}} />],
  ['saved queries', <SavedQueriesPage key="views" />],
  ['integrations', <IntegrationsPage key="integrations" />],
  ['alert destinations', <DestinationsPage key="destinations" />],
]
const VIEW = { id: 'v', name: 'Slow checkout', section: 'traces', params: {}, isShared: true }

describe('a page about what an organization has', () => {
  const readIn = (page: ReactNode, search: string, projects?: object[]) =>
    renderPage(page, {
      search,
      seed: (queryClient) => {
        seed(queryClient)
        const put = (queryKey: readonly unknown[], rows: unknown[]) =>
          queryClient.setQueryData(queryKey, rows)
        if (projects) put(whiskersProjectsQuery().queryKey, projects)
        put(
          organizationsQuery().queryKey,
          ['acme', 'umbrella'].map((login) => ({ login, syncedAt: new Date(AT) })),
        )
        put(repositoriesQuery().queryKey, [
          { id: 1, owner: 'acme', name: 'web', docsPaths: [], unreviewedPaths: [] },
        ])
        put(savedQueriesQuery().queryKey, [
          { ...VIEW, organization: 'acme', createdAt: new Date(AT) },
        ])
        put(integrationsQuery().queryKey, [
          { id: 'd', name: '#acme-ops', organization: 'acme', lastDeliveredAt: null },
        ])
        // The rest failed: Integrations waits for a read that has not answered.
        failReads(queryClient)
      },
    })

  test.each(OWNED)('%s: its own, and nothing of another one', async (_, page) => {
    expect(await readIn(page, '?org=acme')).toMatch(/acme|checkout/)
    expect(await readIn(page, '?org=umbrella')).not.toMatch(/acme|checkout/)
  })

  test.each(OWNED)('%s: one that is not connected here is not an empty one', async (_, page) => {
    const html = await readIn(page, '?org=someone')
    expect(html).toContain('someone not found')
    expect(html).toContain('Show all organizations')
  })

  test.each(OWNED)('%s: one the reader is not in is not empty either', async (_, page) => {
    const theirs = { id: '4', name: 'api', repository: 'hooli/api', keys: [], lastEventAt: null }
    const html = await readIn(page, '?org=hooli', [theirs])
    expect(html).toContain('belong to an organization, and hooli is not one of yours here')
    expect(html).toContain('Show all organizations')
    expect(html).not.toMatch(/>0<|given none|Connect GitHub|reach nobody/)
  })
})
