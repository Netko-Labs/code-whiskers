import { describe, expect, test } from 'bun:test'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { renderToStaticMarkup } from 'react-dom/server'
import { whiskersSuspectCommitsQuery } from '@/integrations/whiskers'
import { SuspectCommits } from './suspect-commits'

const ISSUE = '6762076c-880a-40ba-ac33-2830f16207d5'
const { queryKey } = whiskersSuspectCommitsQuery(ISSUE)
const KNOWN = { version: null, commitStatus: null, repository: null, commits: [] }

async function afterAFailedRead(known?: typeof KNOWN): Promise<string> {
  const client = new QueryClient({ defaultOptions: { queries: { retryOnMount: false } } })
  if (known) client.setQueryData(queryKey, known)
  const refused = () => Promise.reject(new Error('whiskers is away'))
  await client.fetchQuery({ queryKey, queryFn: refused, retry: false }).catch(() => undefined)
  return renderToStaticMarkup(
    <QueryClientProvider client={client}>
      <SuspectCommits issueId={ISSUE} projectId="1" />
    </QueryClientProvider>,
  )
}

describe('SuspectCommits', () => {
  test('it says that the commits did not load, or what it knows of them, never both', async () => {
    expect(await afterAFailedRead()).toContain('did not load')
    expect(await afterAFailedRead(KNOWN)).toContain('carry no release')
    expect(await afterAFailedRead(KNOWN)).not.toContain('did not load')
  })
})
