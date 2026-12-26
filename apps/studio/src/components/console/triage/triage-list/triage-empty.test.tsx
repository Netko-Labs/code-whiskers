import { afterEach, beforeEach, describe, expect, setSystemTime, test } from 'bun:test'
import type { QueryClient } from '@tanstack/react-query'
import { organizationsQuery, triageQuery } from '@/integrations/studio-api'
import {
  whiskersInstanceQuery,
  whiskersIssuesQuery,
  whiskersLogPatternsQuery,
  whiskersOpenPullRequestsQuery,
  whiskersOverviewQuery,
  whiskersProjectsQuery,
  whiskersPullRequestsByRefQuery,
} from '@/integrations/whiskers'
import { failRead, retryReads } from '@/shared/fail-read'
import { proseOf, renderPage, wordsOf } from '@/shared/render-page'
import { WAITING_ISSUE_QUERY } from '../../shared/console-data'
import {
  AT,
  type ConsoleSeed,
  instanceAfter,
  issueRow,
  seedConsole,
  triageRecord,
  VIEWER,
} from '../../shared/console-fixtures'
import type { TriageBucket } from '../../shared/console-model'
import type { TriageSearch } from '../../shared/console-routing'
import { resolveScope } from '../../shared/console-scope'
import { TriageView } from '../triage-view'

beforeEach(() => setSystemTime(AT))
afterEach(() => setSystemTime())

const BUSY: ConsoleSeed = { waiting: [issueRow()] }

const inbox = (seed: ConsoleSeed = {}, search: TriageSearch = {}, bucket: TriageBucket = 'inbox') =>
  renderPage(<TriageView bucket={bucket} search={search} />, {
    seed: (queryClient) => seedConsole(queryClient, seed),
  })

describe('nothing to show', () => {
  test('an empty inbox says so once, and what happened since yesterday', async () => {
    const html = await renderPage(<TriageView bucket="inbox" search={{}} />, {
      seed: (queryClient) => {
        seedConsole(queryClient)
        const day = whiskersOverviewQuery({ range: '24h', offset: AT.getTimezoneOffset() })
        queryClient.setQueryData(day.queryKey, {
          totals: { events: 1240, reviews: 3 },
        } as never)
      },
    })
    expect(wordsOf(html)).toContain('Nothing needs you')
    expect(wordsOf(html)).toContain('Since yesterday: 1,240 errors and 3 reviews.')
  })

  test('where nothing ever arrived it is no achievement, and leads to the setup', async () => {
    const fresh = (search: TriageSearch = {}) =>
      renderPage(<TriageView bucket="inbox" search={search} />, {
        seed: (queryClient) => {
          seedConsole(queryClient)
          queryClient.setQueryData(whiskersInstanceQuery().queryKey, instanceAfter(0))
        },
      })
    const html = await fresh()
    expect(wordsOf(html)).toContain('Nothing has arrived yet')
    expect(html).toMatch(/<a [^>]*href="\/console\/overview"[^>]*>Finish setting up/)
    expect(wordsOf(html)).not.toContain('Nothing needs you')
    expect(html).not.toContain('role="toolbar"')
    expect(wordsOf(await fresh({ done: 1 }))).toContain('Show done')
  })

  test('until it is known whether anything ever arrived, it says neither', async () => {
    const asked = whiskersInstanceQuery()
    const page = (seed: (queryClient: QueryClient) => void) =>
      renderPage(<TriageView bucket="inbox" search={{}} />, {
        seed: (queryClient) => {
          seedConsole(queryClient)
          queryClient.removeQueries(asked)
          seed(queryClient)
        },
      })
    const waiting = await page(() => undefined)
    expect(waiting).toContain('data-slot="skeleton"')
    expect(wordsOf(waiting)).not.toMatch(/Nothing needs you|Nothing has arrived/)
    const failed = await page((queryClient) => failRead(queryClient, asked.queryKey))
    expect(wordsOf(failed)).toContain('Nothing needs you')
  })

  test('it does not have to ask once something is listed or was decided', async () => {
    const unasked = (seed: ConsoleSeed, bucket: TriageBucket) =>
      renderPage(<TriageView bucket={bucket} search={{}} />, {
        seed: (queryClient) => {
          seedConsole(queryClient, seed)
          queryClient.removeQueries(whiskersInstanceQuery())
        },
      })
    const decided = { waiting: [], records: [triageRecord({ status: 'resolved' })] }
    expect(wordsOf(await unasked(decided, 'inbox'))).toContain('Nothing needs you')
    expect(wordsOf(await unasked(BUSY, 'assigned'))).toContain('Nothing assigned to you')
  })

  test('without that answer it makes nothing up', async () => {
    expect(wordsOf(await inbox())).not.toContain('Since yesterday')
  })

  test('nothing has no kinds to pick and no words to look for, only what was done', async () => {
    const empty = await inbox()
    expect(wordsOf(empty)).toContain('Show done')
    expect(wordsOf(empty)).not.toMatch(/Pull requests|All repo/)
    expect(empty).not.toContain('placeholder=')
    expect(empty).toContain('role="toolbar"')
    expect(await inbox({}, {}, 'snoozed')).not.toContain('role="toolbar"')
    const tab = await inbox({}, { filter: 'reviews' })
    expect(wordsOf(tab)).toContain('Pull requests')
    expect(tab).toContain('placeholder=')
  })

  test('an empty tab names what it holds and shows the way out', async () => {
    const words = wordsOf(await inbox(BUSY, { filter: 'reviews' }))
    expect(words).toContain('No pull request needs you')
    expect(words).toContain('Show everything')
    expect(words).not.toContain('Nothing needs you')
  })

  test('a project that was deleted leaves the way out and nothing to choose', async () => {
    const page = <TriageView bucket="inbox" search={{ q: 'tax', filter: 'errors' }} />
    const html = await renderPage(page, {
      search: '?scope=project:99',
      seed: (queryClient) => seedConsole(queryClient, BUSY),
    })
    const words = wordsOf(html)
    expect(words).toContain('Project 99 not found')
    expect(words).toContain('Show all repositories')
    expect(words).not.toContain('Show done')
    expect(words).not.toContain('Pull requests')
    expect(html).not.toContain('placeholder=')
  })

  test('each list has its own words', async () => {
    expect(wordsOf(await inbox({}, {}, 'assigned'))).toContain('Nothing assigned to you')
    expect(wordsOf(await inbox({}, {}, 'snoozed'))).toContain('Nothing snoozed')
  })

  test('also when only the newest of something was read', async () => {
    const records = [
      triageRecord({ assigneeUserId: VIEWER.id }),
      triageRecord({ itemRef: '#8', status: 'snoozed', snoozedUntil: new Date(AT.getTime() + 1) }),
    ]
    const cut = async (bucket: TriageBucket, search: TriageSearch = {}) =>
      wordsOf(
        await renderPage(<TriageView bucket={bucket} search={search} />, {
          seed: (queryClient) => {
            seedConsole(queryClient, { records })
            for (const read of [
              whiskersOpenPullRequestsQuery(),
              whiskersPullRequestsByRefQuery(['acme/web#7', 'acme/web#8']),
            ]) {
              queryClient.setQueryData(read.queryKey, { pulls: [], isCut: true })
            }
          },
        }),
      )
    const note = 'Only the pull requests that moved last were read.'
    for (const [bucket, title] of [
      ['inbox', 'Nothing recent needs you'],
      ['assigned', 'Nothing recent is assigned to you'],
      ['snoozed', 'Nothing recent is snoozed'],
    ] as const) {
      expect(await cut(bucket)).toMatch(new RegExp(`${title}\\n+${note}`))
    }
    expect(await cut('inbox', { done: 1 })).toMatch(/Nothing done in the last 7 days\n+Only the/)
    expect(await cut('snoozed', { filter: 'reviews' })).toContain(note)
  })
})

describe('what did not load', () => {
  const issues = whiskersIssuesQuery(WAITING_ISSUE_QUERY).queryKey
  const pulls = whiskersOpenPullRequestsQuery().queryKey
  const logs = whiskersLogPatternsQuery().queryKey

  const failing = (keys: (readonly unknown[])[], seed: ConsoleSeed = {}) =>
    renderPage(<TriageView bucket="inbox" search={{}} />, {
      seed: (queryClient) => {
        seedConsole(queryClient, seed)
        for (const key of keys) {
          queryClient.removeQueries({ queryKey: key, exact: true })
          failRead(queryClient, key)
        }
      },
    })

  test('an inbox with one list unread is not an empty one, and can be asked again', async () => {
    const words = wordsOf(await failing([logs]))
    expect(words).toContain('Log patterns did not load')
    expect(words).toContain('Try again')
    expect(words).not.toContain('Nothing needs you')
  })

  test('what did load is still there, and says what may be missing', async () => {
    const words = wordsOf(await failing([logs], BUSY))
    expect(words).toContain('TypeError: cart is undefined')
    expect(words).toContain('Log patterns did not load.')
  })

  test('without the decisions nobody knows what is done', async () => {
    const words = wordsOf(await failing([triageQuery().queryKey]))
    expect(words).toContain('Decisions did not load')
    expect(words).toContain('They say what is assigned, snoozed and done.')
  })

  test('all of the worker silent is one problem', async () => {
    const words = wordsOf(await failing([issues, pulls, logs]))
    expect(words).toContain('The inbox did not load')
    expect(words.match(/did not load/g)).toHaveLength(1)
  })

  test('also in a scope, where without its projects the rest was not even asked for', async () => {
    const seed = (queryClient: QueryClient) => {
      seedConsole(queryClient, { scope: resolveScope(null, undefined, 'acme') })
      for (const key of [pulls, whiskersProjectsQuery().queryKey]) {
        queryClient.removeQueries({ queryKey: key, exact: true })
        failRead(queryClient, key)
      }
    }
    const page = <TriageView bucket="inbox" search={{}} />
    const words = wordsOf(await renderPage(page, { search: '?org=acme', seed }))
    expect(words).toContain('The inbox did not load')
    expect(words.match(/did not load/g)).toHaveLength(1)
  })

  test.each(['', '?org=acme', '?scope=acme/web', '?scope=project:1'])(
    'it stands still, whatever mounts beside it and asks again (%p)',
    async (search) => {
      const page = <TriageView bucket="inbox" search={{}} />
      const html = await renderPage(page, { search, seed: retryReads })
      expect(wordsOf(html)).toContain('The inbox did not load')
      expect(html).not.toContain('data-slot="skeleton"')
    },
  )

  test('still loading is not nothing', async () => {
    const html = await renderPage(<TriageView bucket="inbox" search={{}} />)
    expect(wordsOf(html)).not.toContain('Nothing needs you')
    expect(wordsOf(html)).not.toMatch(/\n0\n/)
  })
})

test('the Alerts tab counts only for a member and leaves the other counts alone', async () => {
  const tab = async (login?: string) =>
    proseOf(
      await renderPage(<TriageView bucket="inbox" search={{ filter: 'alerts' }} />, {
        search: '?org=acme&filter=alerts',
        seed(client) {
          const projects = [{ id: '1', repository: 'acme/web', name: 'web' } as never]
          const scope = resolveScope(null, projects, 'acme')
          seedConsole(client, { projects, scope, ...BUSY })
          if (login) client.setQueryData(organizationsQuery().queryKey, [{ login } as never])
        },
      }),
    )
  const theirs = await tab('hooli')
  expect(theirs).toContain('Alerts belong to an organization, and acme is not one of yours here.')
  expect(theirs).toContain('Issues 1')
  expect(theirs).not.toMatch(/Alerts 0|No alert needs you/)
  expect(await tab()).not.toMatch(/Alerts 0|No alert needs you/)
  expect(await tab('acme')).toContain('Alerts 0')
})
