import { describe, expect, test } from 'bun:test'
import type { QueryClient } from '@tanstack/react-query'
import {
  githubLoginQuery,
  organizationsQuery,
  repositoriesQuery,
  repositoryListSchema,
  viewerQuery,
  viewerSchema,
} from '@/integrations/studio-api'
import {
  type PullRequestListParams,
  type WhiskersPullRequest,
  whiskersProjectsQuery,
  whiskersPullRequestListSchema,
  whiskersPullRequestsQuery,
} from '@/integrations/whiskers'
import { failRead } from '@/shared/fail-read'
import { proseOf, renderPage } from '@/shared/render-page'
import { pull, review } from '../shared/review-fixtures'
import type { PullRequestSearch } from './lib'
import { PullRequestsPage } from './pull-requests-page'

const settled = (extra: Parameters<typeof review>[2]) => {
  const read = review(`r-${extra?.prNumber}`, 1, extra)
  return { latest: read, settled: read, headSha: read.headSha }
}
const NONE = { critical: 0, high: 0, medium: 0, low: 0 }

const STUCK = pull({
  id: 'stuck',
  number: 377,
  title: 'Two attempts and a rollback',
  band: 'needs_you',
  open: { ...NONE, high: 2 },
  raised: 6,
  pushes: 5,
  rounds: [
    { reviewId: 'x4', round: 4, verdict: 'needs_changes' },
    { reviewId: 'x5', round: 5, verdict: 'needs_human' },
  ],
  ...settled({ prNumber: 377, loopVerdict: 'needs_human', round: 5 }),
})
const READING = pull({
  id: 'reading',
  number: 905,
  title: 'Tax by region',
  band: 'in_loop',
  pushes: 3,
  latest: review('now', 9, { prNumber: 905, status: 'running', completedAt: null }),
})
const READY = pull({
  id: 'ready',
  number: 418,
  title: 'Ship by the evening',
  band: 'ready',
  open: NONE,
  ...settled({ prNumber: 418, loopVerdict: 'mergeable', round: 3 }),
})

const COUNTS = { open: 14, merged: 200, closed: 31 }
const BANDS = { needs_you: 1, in_loop: 12, ready: 1, unread: 0 }

const answer =
  (
    pullRequests: WhiskersPullRequest[],
    extra: object = {},
    asked: PullRequestListParams = { state: 'open' },
  ) =>
  (queryClient: QueryClient) =>
    queryClient.setQueryData(whiskersPullRequestsQuery(asked).queryKey, {
      pages: [
        whiskersPullRequestListSchema.parse({
          pullRequests,
          nextCursor: null,
          total: pullRequests.length,
          counts: COUNTS,
          bands: BANDS,
          ...extra,
        }),
      ],
      pageParams: [null],
    })

const read = async (
  seed: (queryClient: QueryClient) => void,
  search: PullRequestSearch = {},
  address = '',
) => {
  const html = await renderPage(<PullRequestsPage search={search} />, { search: address, seed })
  return { html, words: proseOf(html) }
}

describe('open pull requests', () => {
  test('stand by what they wait for, and say it in words', async () => {
    const { words } = await read(answer([READY, READING, STUCK]))
    const order = ['Needs you 1', '#377', 'In the loop 12', '#905', 'Ready to merge 1', '#418']
    const places = order.map((text) => words.indexOf(text))
    expect(places).not.toContain(-1)
    expect(places).toEqual([...places].sort((a, b) => a - b))
    expect(words).toContain('2 left after 5 rounds')
    expect(words).toContain('Reading push 3')
    expect(words).not.toContain('Not reviewed')
  })

  test('a row does not repeat its band, and its ring says it to who cannot see it', async () => {
    const waiting = pull({ id: 'new', number: 12, band: 'unread', pushes: 0 })
    const { html, words } = await read(answer([READY, waiting]))
    expect(words.match(/Ready to merge/g)).toHaveLength(1)
    expect(words.match(/Not reviewed/g)).toHaveLength(1)
    expect(html).toContain('aria-label="Ready to merge"')
    expect(html).toContain('aria-label="Not reviewed"')
  })

  test('a ring is closed as far as what held the merge is settled', async () => {
    const { html } = await read(answer([{ ...STUCK, open: { ...NONE, high: 3 }, raised: 6 }]))
    expect(html).toContain('stroke-dasharray="50 100"')
  })

  test('every count is the worker’s, not that of the rows that are here', async () => {
    const { words } = await read(answer([READY], { nextCursor: 'more', total: 14 }))
    expect(words).toContain('Open 14')
    expect(words).toContain('Merged 200')
    expect(words).toContain('Closed 31')
    expect(words).toContain('1 of 14 pull requests')
  })

  test('a row opens its newest review; one nobody reviewed opens on GitHub', async () => {
    const waiting = pull({ id: 'new', number: 12, band: 'unread', pushes: 0 })
    const { html, words } = await read(answer([READING, waiting]))
    expect(html).toContain('href="/console/reviews/now"')
    expect(html).toContain('href="https://github.com/Acme/web/pull/12"')
    expect(words).toContain('On GitHub')
    expect((await read(answer([READING]))).words).not.toContain('On GitHub')
  })

  test('a title leaves the room beside it to the age: a Hebrew one would start at the far end', async () => {
    const { html } = await read(answer([{ ...READY, title: 'שגיאה בתשלום' }]))
    const [, title = ''] = html.match(/data-slot="row-title" class="([^"]*)">שגיאה/) ?? []
    expect(title.split(' ')).toContain('truncate')
    expect(title.split(' ')).not.toContain('flex-1')
  })

  test('a row tells a fork from the original, and does not repeat a chosen repository', async () => {
    const fork = pull({ id: 'fork', number: 7, owner: 'mokafor', band: 'ready' })
    const all = await read(answer([READY, fork]))
    expect(all.words).toContain('Acme/web #418')
    expect(all.words).toContain('mokafor/web #7')
    const chosen = answer([READY], {}, { state: 'open', repository: 'Acme/web' })
    const one = await read(chosen, {}, '?scope=Acme/web')
    expect(one.words).toContain('#418')
    expect(one.words).not.toContain('web #418')
  })

  test('of the organization picked in the sidebar, which the worker is asked for', async () => {
    const own = answer([READY], {}, { state: 'open', owner: 'acme' })
    expect((await read(own, {}, '?org=acme')).words).toContain('#418')
  })

  test('a draft and a repository with reviews off are told in words', async () => {
    const { words } = await read((queryClient) => {
      answer([{ ...READY, isDraft: true }])(queryClient)
      queryClient.setQueryData(
        repositoriesQuery().queryKey,
        repositoryListSchema.parse([
          {
            id: 1,
            installationId: 1,
            owner: 'acme',
            name: 'web',
            isPrivate: false,
            isWatched: false,
            language: null,
            defaultBranch: null,
            pushedAt: null,
            syncedAt: '2026-12-23T12:00:00Z',
          },
        ]),
      )
    })
    expect(words).toContain('· Draft')
    expect(words).toContain('Reviews paused')
  })

  test('rounds are a few small rings with their number in words', async () => {
    const { html } = await read(answer([STUCK]))
    expect(html).toContain('aria-label="5 rounds"')
    expect(html).toContain('Round 5: Needs a person')
  })

  test('without bands from an older worker there is one plain list', async () => {
    const { words } = await read(answer([READY, STUCK], { bands: undefined }))
    expect(words).not.toContain('Needs you')
    expect(words).toContain('#418')
  })
})

describe('a list without rows', () => {
  test('offers the setup only where nothing was ever reviewed', async () => {
    const nothing = { counts: { open: 0, merged: 0, closed: 0 } }
    const unused = await read((queryClient) => {
      answer([], nothing)(queryClient)
      queryClient.setQueryData(repositoriesQuery().queryKey, [])
      queryClient.setQueryData(organizationsQuery().queryKey, [{ login: 'acme' } as never])
    })
    expect(unused.words).toContain('Choose repositories')
    const quiet = await read(answer([]))
    expect(quiet.words).toContain('Nothing open')
    expect(quiet.words).toContain('Look in Merged')
    expect(quiet.words).not.toContain('Choose repositories')
  })

  test('says that a search found nothing here, and where it did', async () => {
    const asked = { state: 'open', q: 'tax' } as const
    const counts = { open: 0, merged: 2, closed: 0 }
    const { words } = await read(answer([], { counts }, asked), { q: 'tax' }, '?q=tax')
    expect(words).toContain('2 pull requests under Merged match')
    expect(words).not.toContain('Choose repositories')
  })

  test('a project without a repository does not borrow the list of everything', async () => {
    const { words } = await read(
      (queryClient) => {
        answer([READY])(queryClient)
        queryClient.setQueryData(whiskersProjectsQuery().queryKey, [
          { id: '7', name: 'worker', repository: null, keys: [] } as never,
        ])
      },
      {},
      '?scope=project:7',
    )
    expect(words).toContain('worker has no repository')
    expect(words).not.toContain('#418')
  })

  test('an address that names no repository says so, instead of a worker that is away', async () => {
    const { words } = await read(answer([READY]), {}, '?scope=checkout')
    expect(words).toContain('No repository is called checkout')
    expect(words).toContain('Show all repositories')
    expect(words).not.toContain('did not load')
  })

  test('nobody signed in with GitHub has none of their own, not everyone’s', async () => {
    const { words } = await read(
      (queryClient) => {
        answer([READY])(queryClient)
        queryClient.setQueryData(githubLoginQuery().queryKey, { login: null })
      },
      { mine: '1' },
      '?mine=1',
    )
    expect(words).toContain('Sign in with GitHub to see the pull requests you opened.')
    expect(words).not.toContain('#418')
  })
})

describe('Mine', () => {
  const Mine = { state: 'open', author: 'ada' } as const
  const Ada = { id: 'u1', name: 'Ada', email: 'ada@example.com', hasAccess: true }
  const signedIn = (githubLogin: string | null) => (queryClient: QueryClient) => {
    answer([READY], {}, Mine)(queryClient)
    queryClient.setQueryData(viewerQuery().queryKey, viewerSchema.parse({ ...Ada, githubLogin }))
  }

  test('goes by the login from the last sign-in, without asking GitHub again', async () => {
    const { html, words } = await read(signedIn('ada'), { mine: '1' }, '?mine=1')
    expect(html).toContain('Pull requests you opened on GitHub')
    expect(words).toContain('#418')
  })

  test('asks GitHub for an account from before that was kept', async () => {
    const { words } = await read(
      (queryClient) => {
        signedIn(null)(queryClient)
        queryClient.setQueryData(githubLoginQuery().queryKey, { login: 'ada' })
      },
      { mine: '1' },
      '?mine=1',
    )
    expect(words).toContain('#418')
  })
})

test('a refresh that failed leaves the list up and says how old it may be', async () => {
  const { words } = await read((queryClient) => {
    answer([READY])(queryClient)
    failRead(queryClient, whiskersPullRequestsQuery({ state: 'open' }).queryKey)
  })
  expect(words).toContain('the last refresh did not go through')
  expect(words).toContain('#418')
})
