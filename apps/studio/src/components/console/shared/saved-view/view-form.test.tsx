import { expect, test } from 'bun:test'
import { Dialog } from '@code-whiskers/ui/components/dialog'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { renderToStaticMarkup } from 'react-dom/server'
import { organizationsQuery } from '@/integrations/studio-api'
import { ViewForm } from './view-form'

const DID_NOT_LOAD = 'Your organizations did not load'
const RETRY = 'Try again'

function formWith(prepare: (client: QueryClient) => void): string {
  const client = new QueryClient({ defaultOptions: { queries: { retryOnMount: false } } })
  prepare(client)
  return renderToStaticMarkup(
    <QueryClientProvider client={client}>
      <Dialog>
        <ViewForm
          initial={{ name: 'Slow checkouts', isShared: false, installationId: null }}
          submitLabel="Save query"
          onSubmit={async () => undefined}
          onClose={() => undefined}
        />
      </Dialog>
    </QueryClientProvider>,
  )
}

test('organizations that did not load are not shown as having none to share with', () => {
  const { queryKey } = organizationsQuery()
  const failed = formWith((client) => {
    client.getQueryCache().build(client, { queryKey }).setState({ status: 'error' })
  })
  expect(failed).toContain(DID_NOT_LOAD)
  expect(failed).toContain(RETRY)

  const none = formWith((client) => client.setQueryData(queryKey, []))
  expect(none).not.toContain(DID_NOT_LOAD)
  expect(none).not.toContain(RETRY)
})
