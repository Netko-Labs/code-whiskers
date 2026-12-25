import { expect, test } from 'bun:test'
import {
  memoryActivityQuery,
  memoryQuery,
  type Organization,
  organizationsQuery,
  repositoriesQuery,
} from '@/integrations/studio-api'
import { proseOf, renderPage } from '@/shared/render-page'
import { ACTIVITY_LIMIT } from '../lib'
import { entryWith, noteWith } from '../lib/utils/fixtures'
import { MemoryPage } from '../memory-page'

const render = async (changes: number) =>
  proseOf(
    await renderPage(<MemoryPage search={{ tab: 'activity' }} />, {
      seed: (queryClient) => {
        const entries = Array.from({ length: changes }, (_, i) => entryWith({ id: `e${i}` }))
        queryClient.setQueryData(memoryActivityQuery().queryKey, entries)
        queryClient.setQueryData(memoryQuery().queryKey, [noteWith()])
        queryClient.setQueryData(organizationsQuery().queryKey, [
          { installationId: 7, login: 'acme' } as Organization,
        ])
        queryClient.setQueryData(repositoriesQuery().queryKey, [])
      },
    }),
  )

test('a list that holds only the newest changes says so', async () => {
  const cut = `the newest ${ACTIVITY_LIMIT} changes; older ones are not listed`
  expect(await render(ACTIVITY_LIMIT - 1)).not.toContain(cut)
  expect(await render(ACTIVITY_LIMIT)).toContain(cut)
})
