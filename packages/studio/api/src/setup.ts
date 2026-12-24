import { auth, hasInstanceAccess } from '@code-whiskers/studio-service'
import { Elysia } from 'elysia'

const sessionOf = async (request: Request) => {
  const signedIn = await auth.api.getSession({ headers: request.headers })
  return signedIn?.session && signedIn.user ? signedIn : null
}

/**
 * Reusable auth macros. Both reject a request without a session (401) and hand the route a typed,
 * non-null `user` + `session`. `auth` is anyone who signed in with GitHub; `member` also needs an
 * installation (403), which is what separates the people who run this instance from everyone else.
 */
export const authPlugin = new Elysia({ name: 'auth-macro' }).macro({
  auth: {
    async derive({ request, status }) {
      const signedIn = await sessionOf(request)
      if (!signedIn) return status(401, 'Unauthorized')
      return { user: signedIn.user, session: signedIn.session }
    },
  },
  member: {
    async derive({ request, status }) {
      const signedIn = await sessionOf(request)
      if (!signedIn) return status(401, 'Unauthorized')
      if (!(await hasInstanceAccess(signedIn.user.id))) return status(403, 'Forbidden')
      return { user: signedIn.user, session: signedIn.session }
    },
  },
})
