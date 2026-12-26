import { expect, test } from 'bun:test'
import { organizationsQuery } from '@/integrations/studio-api'
import { renderPage } from '@/shared/render-page'
import { usePaletteActions } from './use-palette-actions'

test('the palette offers a rule only where one can be made', async () => {
  const Actions = () =>
    usePaletteActions(false)
      .map(({ label }) => label)
      .join(', ')
  const read = (search: string) =>
    renderPage(<Actions />, {
      search,
      seed(client) {
        client.setQueryData(organizationsQuery().queryKey, [{ login: 'acme' } as never])
      },
    })
  expect(await read('?org=acme')).toContain('New alert rule')
  expect(await read('?org=hooli')).not.toContain('New alert rule')
})
