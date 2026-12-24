import { studioEnvConfig } from '@code-whiskers/studio-config'
import { GithubAccessSchema } from '@code-whiskers/studio-domain'
import type { GithubSnapshot } from '../mutations'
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
  if (!token) throw new Error('INTERNAL_TOKEN is not set — the worker cannot answer for GitHub')

  const url = new URL('/internal/github/access', studioEnvConfig.whiskers.url)
  url.searchParams.set('account', String(accountId))
  if (isFresh) url.searchParams.set('fresh', '1')
  const response = await fetch(url, {
    headers: { authorization: `Bearer ${token}`, accept: 'application/json' },
    signal: AbortSignal.timeout(60_000),
  })
  if (!response.ok) throw new Error(`worker answered ${response.status} for GitHub access`)
  return GithubAccessSchema.parse(await response.json())
}
