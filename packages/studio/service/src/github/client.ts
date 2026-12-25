import { StrictOctokit } from '@code-whiskers/octokit'
import { account } from '@code-whiskers/studio-domain'
import { db } from '@code-whiskers/studio-repository'
import { isAPIError } from 'better-auth/api'
import { and, desc, eq } from 'drizzle-orm'
import { RequestError } from 'octokit'
import { auth } from '../auth'
import { couldNotAsk } from './github-unasked'
import type { SignedInGithub } from './types'

/** Somebody waits: by itself octokit sits out a limit, for up to an hour, and retries for 14 seconds. */
const asking = {
  retry: { retries: 1 },
  throttle: { onRateLimit: () => false, onSecondaryRateLimit: () => false },
}

/** GitHub takes a refresh token once: two tabs that open together share what the first one gets. */
const beingRead = new Map<string, Promise<string | null>>()

/** The stored token, renewed if it ran out. It is kept encrypted, so better-auth has to hand it out. */
async function readToken(accountId: string, userId: string): Promise<string | null> {
  try {
    const { accessToken } = await auth.api.getAccessToken({ body: { accountId, userId } })
    return accessToken || null
  } catch (error) {
    if (isAPIError(error) && error.body?.code === 'ACCOUNT_NOT_FOUND') return null
    throw couldNotAsk(error)
  }
}

function tokenOf(accountId: string, userId: string): Promise<string | null> {
  const token =
    beingRead.get(accountId) ??
    readToken(accountId, userId).finally(() => beingRead.delete(accountId))
  beingRead.set(accountId, token)
  return token
}

/**
 * GitHub as a person sees it, and who they are there. Null without an account, or once they took
 * their consent back: GitHub does not renew the token then, better-auth hands out the old one, and
 * GitHub turns that away. Any other failure says nothing about the person: `GithubUnasked`.
 */
export async function octokitForUser(userId: string): Promise<SignedInGithub | null> {
  // Somebody who merged two GitHub accounts has both here: the one they signed in with last counts.
  const [row] = await db
    .select({ id: account.id })
    .from(account)
    .where(and(eq(account.userId, userId), eq(account.providerId, 'github')))
    .orderBy(desc(account.updatedAt))
    .limit(1)
  const token = row && (await tokenOf(row.id, userId))
  if (!token) return null

  const octokit = new StrictOctokit({ ...asking, auth: token })
  try {
    const { data } = await octokit.request('GET /user')
    const { id, login, name, avatar_url: avatarUrl } = data
    return { octokit, accountId: Number(id), profile: { login, name, avatarUrl } }
  } catch (error) {
    if (error instanceof RequestError && error.status === 401) return null
    throw couldNotAsk(error)
  }
}
