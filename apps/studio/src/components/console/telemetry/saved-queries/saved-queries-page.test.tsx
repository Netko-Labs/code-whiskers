import { describe, expect, test } from 'bun:test'
import { organizationsQuery, repositoriesQuery, savedQueriesQuery } from '@/integrations/studio-api'
import { failRead } from '@/shared/fail-read'
import { renderPage, wordsOf } from '@/shared/render-page'
import { SavedQueriesPage } from './saved-queries-page'

test('views that did not load are not called none', async () => {
  const failed = await renderPage(<SavedQueriesPage />, {
    seed: (queryClient) => failRead(queryClient, savedQueriesQuery().queryKey),
  })
  expect(failed).toContain('Saved queries did not load')
  expect(failed).toContain('Try again')
  expect(failed).not.toContain('Nothing saved yet')

  const none = await renderPage(<SavedQueriesPage />, {
    seed: (queryClient) => queryClient.setQueryData(savedQueriesQuery().queryKey, []),
  })
  expect(none).toContain('Nothing saved yet')
})

const view = (id: string, name: string, organization: string | null, isMine = true) => ({
  id,
  name,
  section: 'live-logs',
  params: {},
  isShared: organization !== null,
  organization,
  isMine,
  ownerName: isMine ? 'Mina' : 'Teo Varga',
  createdAt: new Date(0),
})
const OWN = view('1', 'Kept to myself', null)
const VIEWS = [
  OWN,
  view('2', 'Mine for the hive', 'Umbrella'),
  view('3', 'Checkout errors', 'acme', false),
  view('4', 'Raccoon spans', 'Umbrella', false),
]
const NAMES = VIEWS.map(({ name }) => name)

const read = async (search: string, views = VIEWS) => {
  const html = await renderPage(<SavedQueriesPage />, {
    search,
    seed: (queryClient) => {
      queryClient.setQueryData(savedQueriesQuery().queryKey, views as never)
      queryClient.setQueryData(repositoriesQuery().queryKey, [])
      queryClient.setQueryData(
        organizationsQuery().queryKey,
        ['acme', 'umbrella', 'initech'].map((login) => ({ login })) as never,
      )
    },
  })
  const words = wordsOf(html)
  return { words, shown: NAMES.filter((name) => words.includes(name)) }
}

describe('with an organization picked', () => {
  test.each([
    ['', NAMES],
    ['?org=acme', ['Kept to myself', 'Checkout errors']],
    ['?org=umbrella', ['Kept to myself', 'Mine for the hive', 'Raccoon spans']],
    // Picked on another page: what is shared is a whole organization's.
    ['?org=umbrella&scope=umbrella/hive', ['Kept to myself', 'Mine for the hive', 'Raccoon spans']],
    ['?org=initech', ['Kept to myself']],
  ])('%s shows what is shared there, and what nobody shares', async (search, names) => {
    expect((await read(search)).shown).toEqual(names)
  })

  test('without one of its own it says so and leads to all of them, not to a first query', async () => {
    const shared = VIEWS.filter((saved) => saved !== OWN)
    const { words } = await read('?org=initech', shared)
    expect(words).toContain('No saved queries in initech')
    expect(words).toContain('Show all organizations')
    expect(words).not.toContain('Nothing saved yet')
    expect((await read('?org=initec', shared)).words).toContain('initec not found')
  })

  test('a search that finds it in another organization leads there', async () => {
    const elsewhere = await read('?org=acme&q=raccoon')
    expect(elsewhere.words).toContain('No matches')
    expect(elsewhere.words).toContain('Show all organizations')
    expect((await read('?org=acme&q=nowhere')).words).not.toContain('Show all organizations')
    expect((await read('?q=raccoon')).shown).toEqual(['Raccoon spans'])
  })
})
