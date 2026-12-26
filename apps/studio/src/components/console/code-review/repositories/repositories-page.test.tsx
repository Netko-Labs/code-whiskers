import { describe, expect, test } from 'bun:test'
import type { QueryClient } from '@tanstack/react-query'
import {
  instanceQuery,
  organizationsQuery,
  type Repository,
  repositoriesQuery,
  repositoryListSchema,
} from '@/integrations/studio-api'
import {
  whiskersReviewedRepositoriesQuery,
  whiskersReviewedRepositoryListSchema,
} from '@/integrations/whiskers'
import { failRead } from '@/shared/fail-read'
import { proseOf, renderPage } from '@/shared/render-page'
import { repository, review } from '../shared/review-fixtures'
import type { RepositorySearch } from './lib'
import { PathListForm } from './path-list-form'
import { RepositoriesPage } from './repositories-page'
import { SheetSettings } from './sheet-settings'

const WEB = repository({ isAgentMergeAllowed: true })
const API = repository({ id: 2, name: 'api', docsPaths: ['*.md', 'adr/**', 'docs/**'] })
const INFRA = repository({ id: 3, name: 'infra', isWatched: false })

const listed =
  (repositories: Repository[], more?: (queryClient: QueryClient) => void) =>
  (queryClient: QueryClient) => {
    queryClient.setQueryData(repositoriesQuery().queryKey, repositoryListSchema.parse(repositories))
    queryClient.setQueryData(
      whiskersReviewedRepositoriesQuery().queryKey,
      whiskersReviewedRepositoryListSchema.parse([
        { owner: 'acme', repo: 'web', lastReview: review('r1', 1, { prNumber: 418 }) },
      ]),
    )
    queryClient.setQueryData(organizationsQuery().queryKey, [{ login: 'acme' } as never])
    more?.(queryClient)
  }

const read = async (
  seed: (queryClient: QueryClient) => void,
  search: RepositorySearch = {},
  address = '',
) => {
  const html = await renderPage(<RepositoriesPage search={search} />, { search: address, seed })
  return { html, words: proseOf(html) }
}

describe('where Whiskers works', () => {
  test('hundreds of repositories are all listed and counted', async () => {
    const many = Array.from({ length: 230 }, (_, at) => repository({ id: at, name: `repo-${at}` }))
    const { html, words } = await read(listed(many))
    expect(html.match(/data-slot="data-row"/g)).toHaveLength(230)
    expect(words).toContain('All 230')
    expect(words).toContain('Acme 230')
  })

  test('says in words what it may do in each', async () => {
    const { html, words } = await read(listed([WEB, API, INFRA]))
    expect(words).toContain('Reviews Docs-only pushes Not reviewed Who merges')
    expect(words).toContain('Reviews on, docs skipped, agents may merge')
    expect(words).toContain('Reviews paused')
    expect(words).toContain('Agents too')
    expect(words).toContain('People only')
    expect(words).toContain('*.md, adr/** +1')
    expect(html).toContain('aria-label="Let agents merge in api"')
    expect(html).toContain('href="/console/reviews/r1"')
    expect(words).toContain('Whiskers never merges on its own')
  })

  test('cuts the names of long patterns, never how many more there are', async () => {
    const { html } = await read(listed([API]))
    const cut = [...html.matchAll(/class="[^"]*truncate[^"]*"[^>]*>([^<]*)/g)].map(
      (found) => found[1],
    )
    expect(cut).toContain('*.md, adr/**')
    expect(cut.join()).not.toContain('+1')
    expect(html).toContain('counts as docs in api: *.md, adr/** +1"')
  })

  test('does not offer to skip what nobody reads', async () => {
    const { html } = await read(listed([INFRA]))
    expect(html).not.toContain('Skip docs-only pushes to infra')
    expect(html).toContain('Review the pull requests of infra')
  })

  test('says what is not reviewed, and nothing is as easy to change as a full list', async () => {
    const unreviewedPaths = ['src/generated/schema.d.ts', 'data/**', 'legacy/**']
    const { html } = await read(
      listed([WEB, repository({ id: 2, name: 'api', isDocsOnlySkipped: false, unreviewedPaths })]),
    )
    const [none = ''] =
      html.match(/<button[^>]*Change what is not reviewed in web: None"[^>]*>/) ?? []
    const [full = ''] = html.match(/<button[^>]*Change what is not reviewed in api: [^"]*"/) ?? []
    expect(full).toEndWith('api: src/…/schema.d.ts +2"')
    expect(none).toContain('aria-expanded="false"')
    expect(none).not.toContain('font-mono')
    expect(html).toContain('3 patterns not reviewed')
  })

  test('has no list for a repository nobody reviews', async () => {
    const paused = repository({ name: 'infra', isWatched: false, unreviewedPaths: ['data/**'] })
    expect((await read(listed([paused]))).html).not.toContain('not reviewed in infra')
  })

  test('says beside the list what nobody reads anyway, and when a change of it counts', async () => {
    const form = (
      <PathListForm
        list="unreviewedPaths"
        repository={WEB}
        onChange={async () => true}
        onClose={() => undefined}
      />
    )
    const words = proseOf(await renderPage(form))
    expect(words).toContain('Lock files, build output, generated and vendored code and binaries')
    expect(words).toContain('counts from the next push, or from Re-run on a check')
  })

  test('on a phone its sheet has that list too, whatever comes of a push of docs', async () => {
    const entry = { repository: repository({ isDocsOnlySkipped: false }), slug: 'acme/web' }
    const html = await renderPage(<SheetSettings entry={entry} onChange={async () => true} />)
    expect(html).toContain('Change what is not reviewed in web: None')
    expect(html).not.toContain('Change what counts as docs')
  })

  test('its switch says what a pause does to a branch that waits for the check', async () => {
    const wordsOf = async (shown: Repository) => {
      const entry = { repository: shown, slug: 'acme/web' }
      return proseOf(await renderPage(<SheetSettings entry={entry} onChange={async () => true} />))
    }
    const pause = 'A check that a branch requires passes, and stays so after you resume until'
    expect(await wordsOf(INFRA)).toContain(pause)
    expect(await wordsOf(WEB)).not.toContain(pause)
  })

  test('a long name takes a second line on a phone, as any title of a row', async () => {
    const { html } = await read(listed([WEB]))
    const [button = ''] = html.match(/<button[^>]*aria-haspopup="dialog"[^>]*>.*?<\/button>/) ?? []
    expect(button).toContain('data-slot="row-title"')
  })

  test('its tabs count what is on and what is paused, of what is searched for', async () => {
    const all = listed([WEB, API, INFRA])
    const { html, words } = await read(all, { reviews: 'paused' })
    expect(words).toContain('All 3 Reviews on 2 Paused 1')
    expect(html.match(/data-slot="data-row"/g)).toHaveLength(1)
    const searched = await read(all, {}, '?q=infra')
    expect(searched.words).toContain('All 1 Reviews on 0 Paused 1')
  })
})

describe('when something is not known', () => {
  test('what did not come is said once, and no repository is called unread', async () => {
    const { words } = await read(
      listed([WEB, API], (queryClient) => {
        const { queryKey } = whiskersReviewedRepositoriesQuery()
        queryClient.removeQueries({ queryKey })
        failRead(queryClient, queryKey)
      }),
    )
    expect(words).toContain(
      'The server did not answer, so nobody can say when each was last reviewed.',
    )
    expect(words).not.toContain('Never')
  })

  test('one the worker never saw is told as never reviewed', async () => {
    expect((await read(listed([API]))).words).toContain('Never')
  })
})

describe('a list without rows', () => {
  test('an App without repositories is sent to GitHub, one without an App is connected', async () => {
    const given = (queryClient: QueryClient) =>
      queryClient.setQueryData(instanceQuery().queryKey, {
        githubApp: { installUrl: 'https://github.com/apps/whiskers' },
      } as never)
    const empty = await read(listed([], given))
    expect(empty.words).toContain('The App sees no repository')
    expect(empty.html).toContain('https://github.com/apps/whiskers')
    const missing = await read(
      listed([], (queryClient) => queryClient.setQueryData(organizationsQuery().queryKey, [])),
    )
    expect(missing.words).not.toContain('The App sees no repository')
  })

  test.each([
    ['nowhere', [], ''],
    ['in the organization picked', [WEB], '?org=quiet'],
  ])(
    'while the organizations are unread, none %s is not an App that was given none',
    async (_, seen, address) => {
      const unread = await read(
        listed(seen, (queryClient) => {
          const { queryKey } = organizationsQuery()
          queryClient.removeQueries({ queryKey })
          failRead(queryClient, queryKey)
        }),
        {},
        address,
      )
      expect(unread.words).toContain('Repositories did not load')
      expect(unread.words).toContain('All Reviews on Paused')
      expect(unread.words).not.toContain('was given none')
    },
  )

  test('an organization without repositories is not an App without any, nor one nobody knows', async () => {
    const elsewhere = listed([WEB], (queryClient) => {
      const organizations = [{ login: 'acme' }, { login: 'quiet' }]
      queryClient.setQueryData(organizationsQuery().queryKey, organizations as never)
    })
    const quiet = await read(elsewhere, {}, '?org=quiet')
    expect(quiet.words).toContain('No repositories in quiet')
    expect(quiet.words).toContain('Show all organizations')
    expect(quiet.words).not.toContain('The App sees no repository')
    expect((await read(elsewhere, {}, '?org=quite')).words).toContain('quite not found')
    // Picked on another page, and no part of this one: leaving it would change nothing here.
    const beside = await read(elsewhere, {}, '?org=quiet&scope=quiet/web')
    expect(beside.words).toContain('Show all organizations')
    expect(beside.words).not.toContain('Show all repositories')
  })

  test('a search that finds nothing on a tab says where it does', async () => {
    const paused = { reviews: 'paused', q: 'web' } as const
    const { words } = await read(listed([WEB, INFRA]), paused, '?q=web&reviews=paused')
    expect(words).toContain('Nothing here, but 1 repository under All matches. Look in all')
    expect((await read(listed([WEB]), { reviews: 'paused' })).words).toContain('Nothing is paused')
  })
})

test('an organization refresh leaves the repositories and one retry', async () => {
  for (const both of [false, true]) {
    const { words } = await read(
      listed([WEB], (client) => {
        failRead(client, organizationsQuery().queryKey)
        if (both) failRead(client, repositoriesQuery().queryKey)
      }),
      {},
      '?org=acme',
    )
    expect(words).toContain('All 1')
    expect(words).toContain('the last refresh did not go through')
    expect(words.match(/Try again/g)).toHaveLength(1)
  }
})
