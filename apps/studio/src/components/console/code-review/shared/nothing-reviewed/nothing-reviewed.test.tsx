import { describe, expect, test } from 'bun:test'
import type { QueryClient } from '@tanstack/react-query'
import { organizationsQuery, repositoriesQuery } from '@/integrations/studio-api'
import { failRead } from '@/shared/fail-read'
import { proseOf, renderPage } from '@/shared/render-page'
import { repository } from '../review-fixtures'
import { NothingReviewed } from './nothing-reviewed'

const read = async (seed?: (queryClient: QueryClient) => void) =>
  proseOf(
    await renderPage(
      <NothingReviewed
        title="Nothing yet"
        subject="Findings"
        setup="Turn reviews on."
        waiting="Open one."
      />,
      { seed },
    ),
  )
const known = (...repositories: ReturnType<typeof repository>[]) =>
  read((queryClient) => {
    queryClient.setQueryData(repositoriesQuery().queryKey, repositories)
    queryClient.setQueryData(organizationsQuery().queryKey, [{ login: 'acme' } as never])
  })

describe('before the first review', () => {
  test('nobody is asked to turn on what is on', async () => {
    const words = await known(repository(), repository({ isWatched: false }))
    expect(words).toContain('Reviews are on for 1 repository. Open one.')
    expect(words).not.toContain('Turn reviews on')
  })

  test('without a repository to review the setup comes first, also when none could be read', async () => {
    const failed = read((queryClient) => {
      failRead(queryClient, repositoriesQuery().queryKey)
      failRead(queryClient, organizationsQuery().queryKey)
    })
    for (const words of [
      await known(),
      await known(repository({ isWatched: false })),
      await failed,
    ]) {
      expect(words).toContain('Turn reviews on.')
      expect(words).toContain('Choose repositories')
    }
  })

  test('without an organization there is no repository to choose: GitHub comes first', async () => {
    const words = await read((queryClient) => {
      queryClient.setQueryData(repositoriesQuery().queryKey, [])
      queryClient.setQueryData(organizationsQuery().queryKey, [])
    })
    expect(words).toContain('Connect GitHub first')
    expect(words).toContain('Findings belong to an organization.')
    expect(words).not.toContain('Choose repositories')
  })

  test('while nobody knows which it is, nothing is said', async () => {
    expect(await read()).toBe('')
    expect(
      await read((queryClient) => queryClient.setQueryData(repositoriesQuery().queryKey, [])),
    ).toBe('')
  })
})
