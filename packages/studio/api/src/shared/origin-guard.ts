import { studioEnvConfig } from '@code-whiskers/studio-config'
import { Elysia } from 'elysia'

const SAFE_METHODS = new Set(['GET', 'HEAD', 'OPTIONS'])
// Cross-site by design: browser Sentry SDKs and deploy scripts on other origins, and whiskers
// calling in with a token.
const OPEN_PATHS = /^\/api\/(\d+\/(envelope|store|deploys)|internal\/)/

let allowedOrigins: Set<string> | undefined

// Built on first use, not at import. URL.canParse keeps a malformed TRUSTED_ORIGINS entry from
// crashing anything; it just never matches.
function trustedOrigins(): Set<string> {
  allowedOrigins ??= new Set(
    [
      studioEnvConfig.app.baseUrl,
      ...studioEnvConfig.auth.trustedOrigins,
      // PORTLESS=0 dev serves plain localhost while BASE_URL keeps the portless host.
      ...(studioEnvConfig.app.dev ? [`http://localhost:${studioEnvConfig.app.port}`] : []),
    ]
      .filter((origin) => URL.canParse(origin))
      .map((origin) => new URL(origin).origin),
  )
  return allowedOrigins
}

export const isTrustedOrigin = (origin: string): boolean => trustedOrigins().has(origin)

/**
 * Where to sign in from one of studio's other addresses. GitHub returns to BASE_URL alone, and a
 * sign-in that began elsewhere is unknown there. Null where signing in works as it is.
 */
export function signInOriginFor(address: string): string | null {
  const { app, auth } = studioEnvConfig
  const { host } = new URL(address)
  const home = new URL(app.baseUrl)
  const isOther = auth.trustedOrigins.some((origin) => URL.parse(origin)?.host === host)
  return isOther && host !== home.host ? home.origin : null
}

export const FORBIDDEN_ORIGIN = 'Forbidden origin'

/**
 * Cookie-authenticated writes only from our own pages. A request with no Origin carries no
 * ambient browser cookie worth forging, so it passes to the route's own auth.
 */
export function isForeignWrite({ method, headers }: Request): boolean {
  if (SAFE_METHODS.has(method)) return false
  const origin = headers.get('origin')
  return Boolean(origin && !isTrustedOrigin(origin))
}

export const originGuard = new Elysia({ name: 'origin-guard' }).request(({ request, status }) => {
  if (!isForeignWrite(request) || OPEN_PATHS.test(new URL(request.url).pathname)) return
  return status(403, FORBIDDEN_ORIGIN)
})
