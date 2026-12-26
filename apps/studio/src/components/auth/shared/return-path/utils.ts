import { CONSOLE_HOMES, CONSOLE_PATH, PATH_ORIGIN, SIGN_IN_PATH } from './constants'
import type { SignInSearch } from './types'

/** Where someone was going, if it is a page of the console. The value came from an address bar. */
export function consolePathOf(value: unknown): string | undefined {
  if (typeof value !== 'string' || !value.startsWith('/')) return undefined
  const url = URL.parse(value, PATH_ORIGIN)
  if (url?.origin !== PATH_ORIGIN) return undefined
  const isConsole = url.pathname === CONSOLE_PATH || url.pathname.startsWith(`${CONSOLE_PATH}/`)
  return isConsole ? `${url.pathname}${url.search}${url.hash}` : undefined
}

/** Each key is named, also without a value: the router keeps what this leaves out as it was typed. */
export function parseSignInSearch(search: Record<string, unknown>): SignInSearch {
  return {
    redirect: consolePathOf(search.redirect),
    error: typeof search.error === 'string' ? search.error : undefined,
    account: search.account === 'other' ? search.account : undefined,
    ended: String(search.ended) === 'true' || undefined,
  }
}

/** What `/sign-in` has to remember to bring someone back to `href`. */
export function returnTo(href: string): SignInSearch {
  const redirect = consolePathOf(href)
  return redirect && !CONSOLE_HOMES.includes(redirect) ? { redirect } : {}
}

/**
 * GitHub comes back to the sign-in page, which moves on when it worked and says so when it did not.
 * Sending better-auth the page itself would lose any with an encoded slash: it refuses those.
 */
export function signInUrl({ redirect, account }: SignInSearch): string {
  const search = new URLSearchParams({
    ...(redirect && { redirect }),
    ...(account && { account }),
  })
  return search.size > 0 ? `${SIGN_IN_PATH}?${search}` : SIGN_IN_PATH
}
