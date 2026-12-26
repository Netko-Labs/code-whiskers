import { describe, expect, test } from 'bun:test'
import type { QueryClient } from '@tanstack/react-query'
import {
  apiKeysQuery,
  instanceQuery,
  instanceReviewerQuery,
  integrationsQuery,
  organizationsQuery,
  repositoriesQuery,
} from '@/integrations/studio-api'
import {
  whiskersLatestTelemetryQuery,
  whiskersProjectsQuery,
  whiskersServicesQuery,
} from '@/integrations/whiskers'
import { failRead } from '@/shared/fail-read'
import { proseOf, renderPage } from '@/shared/render-page'
import { IntegrationsPage } from './integrations-page'
import { LAST_DAY } from './lib'

const AT = new Date('2026-12-23T12:00:00Z')

const project = (id: string, name: string, repository: string | null) => ({
  id,
  name,
  repository,
  keys: [{ isEnabled: true }],
  lastEventAt: AT,
})

/** Two organizations with everything of their own, and a third that has nothing. */
function seed(queryClient: QueryClient) {
  const put = (queryKey: readonly unknown[], data: unknown) =>
    queryClient.setQueryData(queryKey, data)
  put(instanceQuery().queryKey, { githubApp: {} })
  put(instanceReviewerQuery().queryKey, { github: { app: null, webhooks: null } })
  put(
    organizationsQuery().queryKey,
    ['acme', 'umbrella', 'initech'].map((login) => ({ login, syncedAt: AT })),
  )
  put(repositoriesQuery().queryKey, [
    { owner: 'acme', name: 'checkout', isWatched: true },
    { owner: 'Umbrella', name: 'hive', isWatched: true },
    { owner: 'Umbrella', name: 'raccoon', isWatched: false },
  ])
  put(whiskersProjectsQuery().queryKey, [
    project('7', 'checkout-api', 'acme/checkout'),
    project('8', 'hive-api', 'Umbrella/hive'),
    project('9', 'loose-end', null),
  ])
  for (const [ids, services] of [
    [undefined, ['checkout', 'hive', 'loose']],
    [['7'], ['checkout']],
    [['8'], ['hive']],
  ] as const) {
    const scope = ids && [...ids]
    put(
      whiskersServicesQuery(scope, LAST_DAY).queryKey,
      services.map((service) => ({ service, lastSeen: AT })),
    )
    put(whiskersLatestTelemetryQuery(scope).queryKey, { lastLogAt: AT, lastSpanAt: AT })
  }
  // The client answers these itself: a scope without a project has nothing to ask for.
  put(whiskersServicesQuery([], LAST_DAY).queryKey, [])
  put(whiskersLatestTelemetryQuery([]).queryKey, { lastLogAt: null, lastSpanAt: null })
  put(integrationsQuery().queryKey, [
    { name: '#acme-ops', organization: 'acme', lastDeliveredAt: AT, lastError: null },
    { name: '#hive-ops', organization: 'umbrella', lastDeliveredAt: AT, lastError: null },
  ])
  put(apiKeysQuery().queryKey, [{ name: 'laptop', scope: 'loop', lastUsedAt: AT, revokedAt: null }])
}

const read = async (search = '', more?: (queryClient: QueryClient) => void) => {
  const html = await renderPage(<IntegrationsPage />, {
    search,
    seed: (queryClient) => {
      seed(queryClient)
      more?.(queryClient)
    },
  })
  return proseOf(html)
}

describe('the map is of the organization that is picked', () => {
  test('all of them, when none is', async () => {
    const words = await read()
    expect(words).toContain('acme, umbrella and initech · reviews pull requests in 2 of 3')
    expect(words).toContain('3 projects: checkout-api, hive-api and loose-end')
    expect(words).toContain('3 services in the last 24 hours: checkout, hive and loose')
    expect(words).toContain('#acme-ops and #hive-ops')
  })

  test.each(['?org=umbrella', '?org=umbrella&scope=project:8'])('%s', async (search) => {
    const words = await read(search)
    expect(words).toContain('umbrella · reviews pull requests in 1 of 2 repositories')
    expect(words).toContain('1 project: hive-api')
    expect(words).toContain('1 service in the last 24 hours: hive')
    expect(words).toContain('#hive-ops')
    for (const other of ['acme', 'checkout', 'loose']) expect(words).not.toContain(other)
    // Keys are the reader's own, wherever the console looks.
    expect(words).toContain('1 review loop key of yours: laptop')
  })

  test('one that has nothing is offered each first step, and nobody else’s', async () => {
    const words = await read('?org=initech')
    expect(words).toContain('initech · no repository is shared with the App')
    for (const step of ['Set up a project', 'Set it up', 'Add a destination']) {
      expect(words).toContain(step)
    }
    for (const other of ['acme', 'checkout', 'hive']) expect(words).not.toContain(other)
  })

  test('without any, a destination has nobody to belong to, and GitHub is the step', async () => {
    const withNobody = (queryClient: QueryClient) => {
      for (const { queryKey } of [organizationsQuery(), repositoriesQuery(), integrationsQuery()]) {
        queryClient.setQueryData(queryKey as readonly unknown[], [])
      }
    }
    const words = await read('', withNobody)
    expect(words).toContain('Connect GitHub')
    expect(words).toContain('Each belongs to an organization, so GitHub comes first.')
    expect(words).not.toContain('Add a destination')

    const unread = (queryClient: QueryClient) => {
      withNobody(queryClient)
      const { queryKey } = organizationsQuery()
      queryClient.removeQueries({ queryKey })
      failRead(queryClient, queryKey)
    }
    expect(await read('', unread)).toContain('2 of 5 connections did not load')
  })

  test('one that is not connected here is not asked to connect GitHub', async () => {
    const words = await read('?org=umbrela')
    expect(words).toContain('umbrela not found')
    expect(words).toContain('Show all organizations')
    expect(words).not.toContain('Connect GitHub')
  })
})

test('whose services report is not known without the projects, which is not "none"', async () => {
  const withoutProjects = (queryClient: QueryClient) => {
    const { queryKey } = whiskersProjectsQuery()
    queryClient.removeQueries({ queryKey })
    failRead(queryClient, queryKey)
  }
  const words = await read('?org=acme', withoutProjects)
  expect(words).toContain('2 of 5 connections did not load')
  expect(words).not.toContain('Set it up')
  expect(await read('', withoutProjects)).toContain('1 of 5 connections did not load')
})

test('the lines are known together: one that grows by a line moves none that stands', async () => {
  const withoutKeys = (change: (queryClient: QueryClient, queryKey: readonly unknown[]) => void) =>
    read('', (queryClient) => {
      const { queryKey } = apiKeysQuery()
      queryClient.removeQueries({ queryKey })
      change(queryClient, queryKey)
    })
  expect(await withoutKeys(() => undefined)).not.toContain('#acme-ops')
  expect(await withoutKeys(failRead)).toContain('#acme-ops')
})

test('a destination that was read shows, whoever was asked for the organizations', async () => {
  const words = await read('?org=acme', (client) => {
    const { queryKey } = organizationsQuery()
    client.removeQueries({ queryKey })
    failRead(client, queryKey)
  })
  expect(words).toContain('#acme-ops')
})

const withoutOrganization = (client: QueryClient) => {
  seed(client)
  for (const { queryKey } of [organizationsQuery(), repositoriesQuery(), integrationsQuery()]) {
    client.setQueryData(queryKey as readonly unknown[], [])
  }
}

test('only repositories and destinations belong to the other organization', async () => {
  const words = await read('?org=umbrella', withoutOrganization)
  expect(words).toContain('1 project: hive-api')
  expect(words).toContain('1 service in the last 24 hours: hive')
  expect(words).toContain('1 review loop key of yours: laptop')
  expect(words.match(/umbrella is not one of yours here/g)).toHaveLength(2)
  expect(words).not.toMatch(/Connect GitHub|Add a destination/)
})

test('the way back to all organizations is a button of the size the other rows have', async () => {
  const html = await renderPage(<IntegrationsPage />, {
    search: '?org=umbrella',
    seed: withoutOrganization,
  })
  const [button] = html.match(/<a [^>]*>Show all organizations/) ?? []
  expect(button).toContain('h-control-xs')
})

test('an organization refresh leaves the connections and one retry', async () => {
  for (const both of [false, true]) {
    const words = await read('?org=acme', (client) => {
      failRead(client, organizationsQuery().queryKey)
      if (both) failRead(client, repositoriesQuery().queryKey)
    })
    expect(words).toContain('acme · reviews pull requests in 1 of 1')
    expect(words).toContain('may be out of date: the last refresh did not go through.')
    expect(words.match(/Try again/g)).toHaveLength(1)
  }
})
