import type { BetterAuthOptions } from 'better-auth'

/**
 * better-auth counts per address and path, and starts over only after `window` seconds without a
 * request. A team behind one address shares that count, and behind two proxies everybody does. There
 * is no password here to guess, so reading a session is not counted and a sign-in gets the limit
 * every other path has instead of 3.
 */
export const AUTH_RATE_LIMIT = {
  customRules: {
    '/get-session': false,
    '/sign-in/*': { window: 10, max: 100 },
  },
} satisfies BetterAuthOptions['rateLimit']

/**
 * What better-auth offers beyond signing in with GitHub, and nothing here asks for: a name, a picture
 * and an address are GitHub's to say. Only over HTTP; the server's own calls go on.
 */
export const CLOSED_AUTH_PATHS = [
  '/sign-up/email',
  '/sign-in/email',
  '/verify-email',
  '/send-verification-email',
  '/verify-password',
  '/change-password',
  '/reset-password',
  '/request-password-reset',
  '/change-email',
  '/update-user',
  '/update-session',
  '/delete-user',
  '/delete-user/callback',
  '/link-social',
  '/unlink-account',
  '/list-accounts',
  '/account-info',
  '/get-access-token',
  '/refresh-token',
  '/list-sessions',
  '/revoke-session',
  '/revoke-sessions',
]
