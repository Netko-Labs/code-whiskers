import { getGithubLogin, getViewerStanding } from '@code-whiskers/studio-service'
import { Elysia } from 'elysia'
import { authPlugin } from '../setup'
import { renewedSessionCookies } from '../shared'

export const sessionRoutes = new Elysia({ name: 'session' })
  .use(authPlugin)
  // (◕ᴗ◕✿) who am i, and may i come in? — the console opens with this, so it also renews the session
  .get('/me', { auth: true }, async ({ user, request, set }) => {
    const cookies = await renewedSessionCookies(request.headers)
    if (cookies.length > 0) set.headers['set-cookie'] = cookies
    return { ...user, ...(await getViewerStanding(user.id)) }
  })
  // (=^-ω-^=) the GitHub login behind it — reviews name their author by it
  .get('/me/github', { auth: true }, ({ user }) => getGithubLogin(user.id))
