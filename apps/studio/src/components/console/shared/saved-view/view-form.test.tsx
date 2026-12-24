import { expect, test } from 'bun:test'
import { Dialog } from '@code-whiskers/ui/components/dialog'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { renderToStaticMarkup } from 'react-dom/server'
import { type Organization, organizationsQuery } from '@/integrations/studio-api'
import type { ViewFormProps } from './lib'
import { ViewForm } from './view-form'

const DID_NOT_LOAD = 'Your organizations did not load'
const RETRY = 'Try again'
const ACME: Organization = {
  installationId: 1,
  login: 'acme-labs',
  name: null,
  avatarUrl: null,
  accountType: 'Organization',
  syncedAt: new Date(0),
}
const PRIVATE = { name: 'Slow checkouts', isShared: false, installationId: null }

/** The form as someone in these organizations reads it; `null` is a list that did not load. */
function formFor(
  organizations: Organization[] | null,
  initial: ViewFormProps['initial'] = PRIVATE,
): string {
  const client = new QueryClient({ defaultOptions: { queries: { retryOnMount: false } } })
  const { queryKey } = organizationsQuery()
  if (organizations) client.setQueryData(queryKey, organizations)
  else client.getQueryCache().build(client, { queryKey }).setState({ status: 'error' })
  return renderToStaticMarkup(
    <QueryClientProvider client={client}>
      <Dialog>
        <ViewForm
          initial={initial}
          submitLabel="Save query"
          onSubmit={async () => undefined}
          onClose={() => undefined}
        />
      </Dialog>
    </QueryClientProvider>,
  )
}

test('organizations that did not load are not shown as having none to share with', () => {
  const failed = formFor(null)
  expect(failed).toContain(DID_NOT_LOAD)
  expect(failed).toContain(RETRY)

  const none = formFor([])
  expect(none).not.toContain(DID_NOT_LOAD)
  expect(none).not.toContain(RETRY)
})

test('a query names the organization it is shared with, also after its owner left it', () => {
  const left = { ...PRIVATE, isShared: true, installationId: 2, organization: 'netko' }
  expect(formFor([ACME], left)).toContain('Share with netko')
  expect(formFor([], left)).toContain('Share with netko')
  expect(formFor(null, left)).not.toContain('Share with')
})

test('an organization its owner is in is offered once', () => {
  const inIt = { ...PRIVATE, isShared: true, installationId: 1, organization: 'acme-labs' }
  expect(formFor([ACME], inIt)).toContain('Share with acme-labs')
  expect(formFor([ACME], inIt)).not.toContain('<select')
})
