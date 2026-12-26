import { expect, test } from 'bun:test'
import type { WhiskersProject } from '@/integrations/whiskers'
import { renderPage } from '@/shared/render-page'
import { ProjectHeader } from './project-header'

const PROJECT = {
  id: '7',
  name: 'checkout-api',
  repository: 'acme/checkout',
  keys: [{ id: 'k1', publicKey: 'abc', label: 'Default', isEnabled: true }],
  createdAt: new Date('2026-10-01'),
  issues: 0,
  lastEventAt: null,
} as unknown as WhiskersProject

test('whether anything arrives stands out from what is muted', async () => {
  expect(await renderPage(<ProjectHeader project={PROJECT} />)).toContain(
    '<span class="text-foreground">Nothing received yet.</span>',
  )
})
