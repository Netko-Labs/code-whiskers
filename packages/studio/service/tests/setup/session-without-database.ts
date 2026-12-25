import { createHmac } from 'node:crypto'
import { DrizzleQueryError } from 'drizzle-orm'
import { auth } from '../../src'

const [token = ''] = process.argv.slice(2)
const { authCookies, baseURL, logger, secret } = await auth.$context
const signature = createHmac('sha256', secret).update(token).digest('base64')
const cookie = `${authCookies.sessionToken.name}=${encodeURIComponent(`${token}.${signature}`)}`

const ask = (path: string, init: RequestInit = {}) =>
  auth.handler(new Request(`${baseURL}${path}`, init)).catch(() => null)

await auth.api.getSession({ headers: new Headers({ cookie }) }).catch(() => null)
await ask('/get-session', { headers: { cookie } })
await ask(`/callback/github?code=c&state=${token}`)
await ask('/sign-in/social', {
  method: 'POST',
  headers: { 'content-type': 'application/json' },
  body: JSON.stringify({ provider: 'github', callbackURL: `/console/${token}` }),
})
// Not all of it names an error the same way: on its own, as its message, or among the details.
const failed = new DrizzleQueryError('select 1', [token], new Error('gone'))
for (const said of [[failed], [failed.message], ['not refreshed', { error: failed }]]) {
  Reflect.apply(logger.error, logger, said)
}
process.exit()
