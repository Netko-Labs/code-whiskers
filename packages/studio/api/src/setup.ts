import { hasInstanceAccess } from '@code-whiskers/studio-service'
import { Elysia } from 'elysia'
import { NO_ACCESS } from './shared/no-access'
import { signedInCaller } from './shared/session'

/**
 * Reusable auth macros. Both reject a request without a session (401) and hand the route a typed,
 * non-null `user` + `session`. `auth` is anyone who signed in with GitHub; `member` also needs an
 * approved installation (403 with the reason), which is what separates the people who run this
 * instance from everyone else.
 */
export const authPlugin = new Elysia({ name: 'auth-macro' }).macro({
  auth: {
    async derive({ request, status }) {
      const signedIn = await signedInCaller(request.headers)
      if (!signedIn) return status(401, 'Unauthorized')
      return { user: signedIn.user, session: signedIn.session }
    },
  },
  member: {
    async derive({ request, status }) {
      const signedIn = await signedInCaller(request.headers)
      if (!signedIn) return status(401, 'Unauthorized')
      if (!(await hasInstanceAccess(signedIn.user.id))) return status(403, NO_ACCESS)
      return { user: signedIn.user, session: signedIn.session }
    },
  },
})
