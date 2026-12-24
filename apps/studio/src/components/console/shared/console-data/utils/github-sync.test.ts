import { describe, expect, test } from 'bun:test'
import { QueryClient } from '@tanstack/react-query'
import { STUDIO_QUERY_KEY } from '@/integrations/studio-api'
import { WHISKERS_QUERY_KEY } from '@/integrations/whiskers'
import { refetchAfterSync } from './github-sync'

describe('refetchAfterSync', () => {
  test('retries what the worker refused and leaves what it answered alone', async () => {
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
    const refused = [WHISKERS_QUERY_KEY, 'issues']
    const answered = [WHISKERS_QUERY_KEY, 'services']
    const orgs = [STUDIO_QUERY_KEY, 'orgs']
    await client.prefetchQuery({
      queryKey: refused,
      queryFn: () => Promise.reject(new Error('401')),
    })
    client.setQueryData(answered, [])
    client.setQueryData(orgs, [])

    await refetchAfterSync(client)

    expect(client.getQueryState(refused)?.isInvalidated).toBe(true)
    expect(client.getQueryState(answered)?.isInvalidated).toBe(false)
    expect(client.getQueryState(orgs)?.isInvalidated).toBe(true)
  })
})
