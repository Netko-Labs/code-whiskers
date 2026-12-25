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
