import { expect, test } from 'bun:test'
import type { Organization } from '@/integrations/studio-api'
import { renderPage } from '@/shared/render-page'
import { useDestinationForm } from './use-destination-form'

const [ACME, UMBRELLA, HOOLI] = ['acme', 'umbrella', 'hooli'].map((login, index) => ({
  login,
  installationId: index + 1,
})) as [Organization, Organization, Organization]

/** Whose a new destination is before anybody chose. */
function startsWith(search: string, installations = [ACME, UMBRELLA]): Promise<string> {
  const Form = () =>
    useDestinationForm({ destination: null, installations, onSaved: () => {} }).fields
      .installationId
  return renderPage(<Form />, { search })
}

test('a new destination is for the organization in view, among those it can be for', async () => {
  expect(await startsWith('')).toBe('1')
  expect(await startsWith('?org=Umbrella')).toBe('2')
  expect(await startsWith('?scope=umbrella/hive')).toBe('2')
  expect(await startsWith('?org=umbrella', [HOOLI, ACME])).toBe('3')
})
