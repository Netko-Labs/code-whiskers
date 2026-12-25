import { describe, expect, test } from 'bun:test'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { renderToStaticMarkup } from 'react-dom/server'
import { SetupChip } from './setup-chip'

describe('SetupChip', () => {
  test('a chip that is hidden asks nobody how far the setup is', () => {
    const client = new QueryClient()
    const html = renderToStaticMarkup(
      <QueryClientProvider client={client}>
        <SetupChip />
      </QueryClientProvider>,
    )
    expect(html).toBe('')
    expect(client.getQueryCache().getAll()).toEqual([])
  })
})
