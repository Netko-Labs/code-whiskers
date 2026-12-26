import { expect, test } from 'bun:test'
import missingAssets from './plugins/missing-assets'

const KEPT = 'public, max-age=31536000, immutable'

type Answered = (response: Response, event: { req: Request }) => void
let answered: Answered = () => {}
missingAssets({
  hooks: { hook: (_: 'response', listener: Answered) => (answered = listener) },
} as unknown as Parameters<typeof missingAssets>[0])

test.each([
  ['/assets/console-1a2b.js', 200, KEPT],
  ['/assets/console-1a2b.js', 304, KEPT],
  ['/assets/console-of-the-next-build.js', 404, 'no-store'],
  ['/assets/console-1a2b.js', 503, 'no-store'],
  ['/console', 404, KEPT],
])('%s that answers %i may be kept as "%s"', (path, status, caching) => {
  const response = new Response(null, { status, headers: { 'cache-control': KEPT } })
  answered(response, { req: new Request(`https://studio.test${path}`) })
  expect(response.headers.get('cache-control')).toBe(caching)
})
