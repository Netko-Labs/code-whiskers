import { describe, expect, test } from 'bun:test'
import type { QueryClient } from '@tanstack/react-query'
import { organizationsQuery, repositoriesQuery } from '@/integrations/studio-api'
import {
  whiskersHotspotListSchema,
  whiskersHotspotsQuery,
  whiskersProjectsQuery,
} from '@/integrations/whiskers'
import { failRead } from '@/shared/fail-read'
import { proseOf, renderPage } from '@/shared/render-page'
import { CodebaseMapPage } from './codebase-map-page'
import type { CodebaseMapSearch } from './lib'

const spot = (directory: string, extra: object = {}) => ({
  repository: 'acme/checkout',
  directory,
  owners: [],
  findings: 1,
  critical: 0,
  high: 0,
  medium: 0,
  low: 1,
  pullRequests: 1,
  lastSeen: '2026-12-23T12:00:00Z',
  ...extra,
})

const mapped =
  (...spots: object[]) =>
  (queryClient: QueryClient) =>
    queryClient.setQueryData(
      whiskersHotspotsQuery().queryKey,
      whiskersHotspotListSchema.parse(spots),
    )

const read = async (
  seed: (queryClient: QueryClient) => void,
  search: CodebaseMapSearch = {},
  address = '',
) => {
  const html = await renderPage(<CodebaseMapPage search={search} />, { search: address, seed })
  return { html, words: proseOf(html), drawn: html.replaceAll(/<[^>]+>/g, '') }
}

describe('the codebase map', () => {
  const busy = spot('src/pay', { findings: 12, high: 8, low: 4 })

  test('draws every row on the scale of the busiest directory, also when that is filtered out', async () => {
    const both = await read(mapped(busy, spot('src')))
    expect(both.html.match(/viewBox="0 0 12 16"/g)).toHaveLength(2)
    const one = await read(mapped(busy, spot('lib')), { q: 'lib' }, '?q=lib')
    expect(one.html.match(/viewBox="0 0 12 16"/g)).toHaveLength(1)
    expect(both.drawn).toContain('src/pay/')
    expect(one.drawn).not.toContain('src/pay/')
  })

  test('says the ticks in words, and nothing of owners nobody read yet', async () => {
    const { html, words } = await read(mapped(busy, spot('src', { isOwnerKnown: false })))
    expect(html).toContain('aria-label="8 high, 4 low"')
    expect(words.split('no owner')).toHaveLength(2)
    expect(html).toContain('aria-expanded="false"')
  })

  test('folds a long directory after a folder, not inside its name', async () => {
    const { html } = await read(mapped(spot('packages/payment-methods')))
    expect(html).toMatch(/>packages\/<\/span><span[^>]*>payment-methods\/<\/span>/)
  })

  test('finds nobody’s directory for an owner only once GitHub named them all', async () => {
    const search = async (isOwnerKnown: boolean) =>
      (await read(mapped(busy, spot('src', { isOwnerKnown })), { q: 'payments' }, '?q=payments'))
        .words
    expect(await search(false)).toContain('yet: GitHub has not named every owner')
    expect(await search(true)).toContain('No directory matches “payments”.')
  })

  test('tells a fork from the original, and says a chosen repository once', async () => {
    const both = await read(mapped(busy, spot('src', { repository: 'mokafor/checkout' })))
    expect(both.words).toContain('acme/checkout')
    expect(both.words).toContain('mokafor/checkout')
    const one = await read(mapped(busy, spot('src')), {}, '?scope=acme/checkout')
    expect(one.words.split('checkout')).toHaveLength(2)
    expect(one.words).toContain('No owner')
  })

  test('narrowed to nothing it is a search without matches, not a map without findings', async () => {
    const { words } = await read(mapped(spot('src')), { blocking: '1' }, '?blocking=1')
    expect(words).not.toContain('No findings yet')
    expect(words).not.toContain('Choose repositories')
    const unused = await read((queryClient) => {
      mapped()(queryClient)
      queryClient.setQueryData(repositoriesQuery().queryKey, [])
      queryClient.setQueryData(organizationsQuery().queryKey, [{ login: 'acme' } as never])
    })
    expect(unused.words).toContain('Choose repositories')
  })

  test('a project without a repository gets no map of everything', async () => {
    const { words, drawn } = await read(
      (queryClient) => {
        mapped(busy)(queryClient)
        queryClient.setQueryData(whiskersProjectsQuery().queryKey, [
          { id: '7', name: 'worker', repository: null, keys: [] } as never,
        ])
      },
      {},
      '?scope=project:7',
    )
    expect(words).toContain('worker has no repository')
    expect(drawn).not.toContain('src/pay/')
  })

  test('stays up when a refresh fails, and says so', async () => {
    const { words, drawn } = await read((queryClient) => {
      mapped(busy)(queryClient)
      failRead(queryClient, whiskersHotspotsQuery().queryKey)
    })
    expect(words).toContain('the last refresh did not go through')
    expect(drawn).toContain('src/pay/')
  })
})
