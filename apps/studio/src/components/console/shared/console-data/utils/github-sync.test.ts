import { describe, expect, test } from 'bun:test'
import { GITHUB_AWAY, GITHUB_SPENT } from '@code-whiskers/studio-domain'
import { QueryClient, QueryObserver } from '@tanstack/react-query'
import { alertFiringsQuery, alertPreviewQuery, alertRulesQuery } from '@/integrations/alerts-api'
import { ResponseError } from '@/integrations/observability'
import {
  apiKeysQuery,
  instanceHealthQuery,
  instanceQuery,
  integrationsQuery,
  membersQuery,
  memoryActivityQuery,
  memoryQuery,
  organizationsQuery,
  recentTriageActivityQuery,
  repositoriesQuery,
  STUDIO_QUERY_KEY,
  savedQueriesQuery,
  studioStorageQuery,
  triageActivityQuery,
  triageQuery,
} from '@/integrations/studio-api'
import { WHISKERS_QUERY_KEY } from '@/integrations/whiskers'
import { isBeforeFirstAccount, refetchAfterSync, uncheckedNote } from './github-sync'

const org = (installationId: number, login = `org-${installationId}`) => ({ installationId, login })
const repo = (name: string) => ({ installationId: 1, owner: 'org-1', name })

const ORGS = organizationsQuery().queryKey
const REPOSITORIES = repositoriesQuery().queryKey
const TRIAGE = triageQuery().queryKey

const quietClient = () => new QueryClient({ defaultOptions: { queries: { retry: false } } })

/** Keeps a read open as a mounted page does; each request takes the next answer, then the last one. */
function openRead(client: QueryClient, queryKey: readonly unknown[], ...answers: unknown[]) {
  let asked = 0
  const queryFn = () => {
    const answer = answers[Math.min(asked, answers.length - 1)]
    asked += 1
    return answer instanceof Error ? Promise.reject(answer) : Promise.resolve(answer)
  }
  new QueryObserver(client, { queryKey, queryFn }).subscribe(() => undefined)
  return () => asked
}

const everyRead = (client: QueryClient) =>
  Promise.allSettled(
    client
      .getQueryCache()
      .getAll()
      .map((query) => query.promise),
  )

describe('refetchAfterSync', () => {
  test('retries what the worker refused and leaves what it answered alone', async () => {
    const client = quietClient()
    const refused = openRead(client, [WHISKERS_QUERY_KEY, 'issues'], new Error('401'), [])
    const answered = openRead(client, [WHISKERS_QUERY_KEY, 'services'], [])
    await everyRead(client)

    await refetchAfterSync(client)

    expect(refused()).toBe(2)
    expect(answered()).toBe(1)
  })

  test('leaves a read that got no answer to the outage watch, and its message on screen', async () => {
    const client = quietClient()
    const unanswered = [
      openRead(client, [WHISKERS_QUERY_KEY, 'project'], new ResponseError('no answer', 502)),
      openRead(client, [WHISKERS_QUERY_KEY, 'issue'], new TypeError('Failed to fetch')),
      openRead(client, TRIAGE, new ResponseError('broken', 500)),
    ]
    await everyRead(client)

    await refetchAfterSync(client)

    expect(unanswered.map((asked) => asked())).toEqual([1, 1, 1])
  })

  test('a sync that found nothing new asks again only for what a sync writes', async () => {
    const client = quietClient()
    const written = [
      openRead(client, ORGS, [org(1), org(2)], [org(2), org(1)]),
      openRead(client, REPOSITORIES, [repo('api')]),
      openRead(client, membersQuery().queryKey, []),
      openRead(client, [STUDIO_QUERY_KEY, 'a-read-added-later'], []),
    ]
    const byAccess = [
      TRIAGE,
      recentTriageActivityQuery().queryKey,
      triageActivityQuery({ scope: 'org-1/api', itemKind: 'review', itemRef: '#1' }).queryKey,
      alertRulesQuery().queryKey,
      alertFiringsQuery().queryKey,
      alertPreviewQuery(null).queryKey,
      integrationsQuery().queryKey,
      memoryQuery().queryKey,
      memoryActivityQuery().queryKey,
      savedQueriesQuery().queryKey,
      apiKeysQuery().queryKey,
      instanceQuery().queryKey,
      instanceHealthQuery().queryKey,
      studioStorageQuery().queryKey,
    ].map((queryKey) => openRead(client, queryKey, []))
    await everyRead(client)

    await refetchAfterSync(client)

    expect(written.map((asked) => asked())).toEqual([2, 2, 2, 2])
    expect(byAccess.map((asked) => asked())).toEqual(byAccess.map(() => 1))
  })

  test.each([
    ['let someone in', ORGS, [], [org(1)]],
    ['took someone out', ORGS, [org(1), org(2)], [org(1)]],
    ['renamed an organization', ORGS, [org(1)], [org(1, 'renamed')]],
    ['added a repository', REPOSITORIES, [repo('api')], [repo('api'), repo('web')]],
  ])('a sync that %s asks for every decision again', async (_, queryKey, before, after) => {
    const client = quietClient()
    openRead(client, queryKey, before, after)
    const triage = openRead(client, TRIAGE, [])
    await everyRead(client)

    await refetchAfterSync(client)

    expect(triage()).toBe(2)
  })

  test('a decision that was refused starts over even when nothing new was found', async () => {
    const client = quietClient()
    openRead(client, ORGS, [org(1)])
    const triage = openRead(client, TRIAGE, new Error('403'), [])
    await everyRead(client)

    await refetchAfterSync(client)

    expect(triage()).toBe(2)
  })
})

test.each([
  ['nothing is known of them yet', [], false],
  ['none is there', [[]], true],
  ['there is one', [[org(1)]], false],
  ['they could not be read', [new Error('502')], false],
])('an open page looks for the first account by itself: %s', async (_, answers, isLooking) => {
  const client = quietClient()
  if (answers.length) openRead(client, ORGS, ...answers)
  await everyRead(client)

  expect(isBeforeFirstAccount(client)).toBe(isLooking)
})

test('a sync nobody asked for names what someone can mend, else what it leaves open', () => {
  const refused = new ResponseError('set GITHUB_APP_ID on the worker.', 424)
  const cut = new TypeError('Failed to fetch')
  const open = 'GitHub could not be checked: repositories and access may be out of date'
  expect(uncheckedNote(refused, true)).toBe(
    'GitHub could not be checked: set GITHUB_APP_ID on the worker.',
  )
  expect(uncheckedNote(cut, true)).toBe(open)
  expect(uncheckedNote(refused, false)).toBeNull()
  expect(uncheckedNote(cut, false)).toBe(open)
  // The wait of a used up limit is said once, on "Sync now": here it would stand and go stale.
  for (const reason of [`${GITHUB_AWAY}.`, `${GITHUB_SPENT}, try again in 23 minutes.`]) {
    const passing = new ResponseError(reason, 424)
    expect(uncheckedNote(passing, true)).toBe(open)
    expect(uncheckedNote(passing, false)).toBe(open)
  }
})
