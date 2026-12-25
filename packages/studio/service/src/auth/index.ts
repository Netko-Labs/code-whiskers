import { createLogger } from '@code-whiskers/logger'
import { studioEnvConfig } from '@code-whiskers/studio-config'
import { account, jwks, session, user, verification } from '@code-whiskers/studio-domain'
import { db } from '@code-whiskers/studio-repository'
import { betterAuth } from 'better-auth'
import { drizzleAdapter } from 'better-auth/adapters/drizzle'
import { jwt, lastLoginMethod } from 'better-auth/plugins'
import type { GithubProfile } from 'better-auth/social-providers'
import { AUTH_RATE_LIMIT } from './constants'

const logger = createLogger('auth')
const { socialProviders, ...authOptions } = studioEnvConfig.auth

/**
 * A GitHub App's user token reads emails only with the App's "Email addresses" permission; without
 * it, a user with a private email arrives with none and better-auth refuses the sign-in.
 */
function noreplyEmailWhenHidden(profile: GithubProfile) {
  return profile.email ? {} : { email: `${profile.id}+${profile.login}@users.noreply.github.com` }
}

/**
 * GitHub only. The sync needs a GitHub token to read installations, so an
 * account that arrived another way could sign in and see nothing.
 */
export const auth = betterAuth({
  appName: 'Studio',
  baseURL: studioEnvConfig.app.baseUrl,
  basePath: '/api/auth',
  // Its own logger prints errors whole: a session it could not look up, with the session's token.
  logger: {
    log: (level, ...said: unknown[]) => {
      const err = said.find((part) => part instanceof Error)
      const [message = 'failed', ...about] = said.filter((part) => part !== err)
      logger[level]({ err, ...(about.length > 0 && { about }) }, String(message))
    },
  },
  database: drizzleAdapter(db, {
    provider: 'pg',
    schema: {
      user,
      session,
      account,
      verification,
      jwks,
    },
  }),
  advanced: {
    cookiePrefix: 'studio',
  },
  rateLimit: AUTH_RATE_LIMIT,
  // For the failures that lost the page they started from, such as a sign-in link used twice.
  onAPIError: {
    errorURL: new URL('/sign-in', studioEnvConfig.app.baseUrl).toString(),
    // Its router would print a fault whole and tell nobody: start.ts logs and reports it like ours.
    throw: true,
  },
  account: {
    encryptOAuthTokens: true,
    accountLinking: {
      enabled: true,
    },
  },
  plugins: [
    jwt({
      jwt: {
        expirationTime: '1d',
      },
    }),
    lastLoginMethod(),
  ],
  ...authOptions,
  socialProviders: {
    ...socialProviders,
    github: socialProviders.github && {
      ...socialProviders.github,
      mapProfileToUser: noreplyEmailWhenHidden,
    },
  },
})
