import { expect, test } from 'bun:test'
import { Route as ApiRoute } from '@/routes/api/$'
import { Route as AuthRoute } from '@/routes/api/auth/$'

type Answers = (context: { request: Request }) => Promise<Response>
type Handlers = Partial<Record<'POST' | 'ANY', Answers>>

test.each([
  ['/api/triage', ApiRoute],
  ['/api/auth/sign-in/social', AuthRoute],
])('%s parses no large body for a caller nobody has looked at yet', async (path, route) => {
  const handlers = route.options.server?.handlers as unknown as Handlers | undefined
  const request = new Request(`https://studio.test${path}`, {
    method: 'POST',
    headers: { 'content-type': 'application/json', 'content-length': String(1024 * 1024 + 1) },
    body: '{}',
  })
  const answer = await (handlers?.POST ?? handlers?.ANY)?.({ request })
  expect(answer?.status).toBe(413)
})

test.each(['/api/42/envelope/', '/api/42/store/'])(
  '%s tells a browser on another site that it may send',
  async (path) => {
    const handlers = ApiRoute.options.server?.handlers as unknown as Handlers | undefined
    const headers = { origin: 'https://shop.test', 'access-control-request-method': 'POST' }
    const request = new Request(`https://studio.test${path}`, { method: 'OPTIONS', headers })
    const answer = await handlers?.ANY?.({ request })
    expect(answer?.status).toBe(204)
    expect(answer?.headers.get('access-control-allow-origin')).toBe('*')
  },
)
