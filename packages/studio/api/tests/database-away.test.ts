import { expect, test } from 'bun:test'
import { createHmac } from 'node:crypto'

// Nothing listens there, as while Postgres restarts. The clients read it as their modules load.
process.env.DATABASE_URL = 'postgres://nobody@127.0.0.1:1/none'
const { auth } = await import('@code-whiskers/studio-service')
const { app } = await import('../src/app')

async function sessionCookie(token: string): Promise<string> {
  const { authCookies, secret } = await auth.$context
  const signature = createHmac('sha256', secret).update(token).digest('base64')
  return `${authCookies.sessionToken.name}=${encodeURIComponent(`${token}.${signature}`)}`
}

test.each([
  ['GET', '/keys', undefined],
  ['GET', '/saved-queries', undefined],
  ['POST', '/triage', { scope: 'acme/shop', itemKind: 'issue', itemRef: '1', status: 'resolved' }],
])(
  'a session nobody can look up is a fault, never an answer: %s %s',
  async (method, path, body) => {
    const answer = await app.handle(
      new Request(`http://studio.test/api${path}`, {
        method,
        headers: { 'content-type': 'application/json', cookie: await sessionCookie('a-token') },
        ...(body && { body: JSON.stringify(body) }),
      }),
    )
    expect(answer.status).toBe(500)
  },
)
