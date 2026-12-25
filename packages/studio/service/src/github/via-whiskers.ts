import { studioEnvConfig } from '@code-whiskers/studio-config'
import { GithubAccessSchema, WhiskersRefusalSchema } from '@code-whiskers/studio-domain'
import type { GithubSnapshot } from '../mutations'
import { WHISKERS_REFUSED_TOKEN } from '../whiskers'
import { GithubUnasked } from './github-unasked'
import type { SyncOptions } from './types'

/** GitHub refuses /user/installations to OAuth App tokens with exactly this. */
export function isOauthAppRefusal(error: unknown): boolean {
  const { status, message } = error as { status?: number; message?: string }
  return status === 403 && /authorized to a GitHub App/i.test(message ?? '')
}

/**
 * The worker holds the App's own credentials, so it answers for a GitHub account where the person's
 * token cannot: an OAuth App's token may not list installations, and a re-check has none.
 */
export async function fetchSnapshotViaWhiskers(
  accountId: number,
  { isFresh = false }: SyncOptions = {},
): Promise<GithubSnapshot> {
  const token = studioEnvConfig.whiskers.internalToken
  if (!token)
    throw new GithubUnasked('set INTERNAL_TOKEN on studio and on the worker, the same one')

  const url = new URL('/internal/github/access', studioEnvConfig.whiskers.url)
  url.searchParams.set('account', String(accountId))
  if (isFresh) url.searchParams.set('fresh', '1')
  const response = await fetch(url, {
    headers: { authorization: `Bearer ${token}`, accept: 'application/json' },
    signal: AbortSignal.timeout(60_000),
  }).catch(() => {
    throw new GithubUnasked(
      'Whiskers is not answering, and only it can ask GitHub for this sign-in',
    )
  })
  if (response.ok) return GithubAccessSchema.parse(await response.json())
  if (response.status === 401) throw new GithubUnasked(WHISKERS_REFUSED_TOKEN)
  const { data: refusal } = WhiskersRefusalSchema.safeParse(await response.json().catch(() => null))
  throw refusal
    ? new GithubUnasked(refusal.error)
    : new Error(`worker answered ${response.status} for GitHub access`)
}
