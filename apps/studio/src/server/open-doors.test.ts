import { expect, test } from 'bun:test'
import { Route as ApiRoute } from '@/routes/api/$'
import { Route as AuthRoute } from '@/routes/api/auth/$'

interface Posted {
  POST: (context: { request: Request }) => Promise<Response>
}

test.each([
  ['/api/triage', ApiRoute],
  ['/api/auth/sign-in/social', AuthRoute],
])('%s parses no large body for a caller nobody has looked at yet', async (path, route) => {
  const handlers = route.options.server?.handlers as unknown as Posted | undefined
  const request = new Request(`https://studio.test${path}`, {
    method: 'POST',
    headers: { 'content-type': 'application/json', 'content-length': String(1024 * 1024 + 1) },
    body: '{}',
  })
  const answer = await handlers?.POST({ request })
  expect(answer?.status).toBe(413)
})
