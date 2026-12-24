import { expect, test } from 'bun:test'
import { savedQueriesQuery } from '@/integrations/studio-api'
import { failRead } from '@/shared/fail-read'
import { renderPage } from '@/shared/render-page'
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
