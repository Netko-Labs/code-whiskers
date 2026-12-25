import { expect, test } from 'bun:test'
import { renderToStaticMarkup } from 'react-dom/server'
import { useRealtimeFallback } from './use-realtime-fallback'

test('a page that follows announcements asks by itself as long as there are none', () => {
  const Asks = () => useRealtimeFallback(5_000)
  expect(renderToStaticMarkup(<Asks />)).toBe('5000')
})
