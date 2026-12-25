import { expect, test } from 'bun:test'
import { renderToStaticMarkup } from 'react-dom/server'
import type { ApiKey } from '@/integrations/studio-api'
import { ApiKeyRow } from './api-key-row'

const KEY: ApiKey = {
  id: 'k1',
  name: 'claude on my laptop',
  prefix: 'cw_abcdefg',
  scope: 'loop',
  lastUsedAt: null,
  revokedAt: null,
  createdAt: new Date(),
}

test('that a key can merge is not cut off where the row is narrow', () => {
  const html = renderToStaticMarkup(<ApiKeyRow apiKey={KEY} onRevoke={() => {}} />)
  const [, classes, text] = html.match(/<span class="([^"]*)">([^<]*merge)</) ?? []
  expect(text).toEndWith('review loop and merge')
  expect(classes).not.toMatch(/truncate|line-clamp|nowrap/)
})
