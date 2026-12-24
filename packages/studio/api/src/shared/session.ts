import { auth } from '@code-whiskers/studio-service'

/**
 * Who is asking. It leaves the daily renewal alone: better-auth moves the expiry in the database and
 * hands back a cookie, and a renewal whose cookie is dropped here signs people out on day seven.
 */
export async function signedInCaller(headers: Headers) {
  const signedIn = await auth.api.getSession({ headers, query: { disableRefresh: true } })
  return signedIn?.user ? signedIn : null
}

/** The renewed cookie once the session is a day old, nothing the rest of the time. */
export async function renewedSessionCookies(headers: Headers): Promise<string[]> {
  const renewed = await auth.api.getSession({ headers, returnHeaders: true })
  return renewed.headers.getSetCookie()
}
