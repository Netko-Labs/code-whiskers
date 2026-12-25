import { QUOTA_RESERVE, TOO_FAST } from './constants'
import type { FailedRequest, Quota, QuotaHeaders } from './types'

/** What GitHub said is left of the hour, by account and by API: REST and GraphQL count apart. */
const quotas = new Map<string, Map<string, Quota>>()

export function noteQuota(account: string, headers: QuotaHeaders | undefined): void {
  const limit = Number(headers?.['x-ratelimit-limit'])
  const remaining = Number(headers?.['x-ratelimit-remaining'])
  const resetsAt = Number(headers?.['x-ratelimit-reset']) * 1_000
  if (!(limit > 0) || Number.isNaN(remaining) || Number.isNaN(resetsAt)) return
  const key = account.toLowerCase()
  const known = quotas.get(key) ?? new Map<string, Quota>()
  known.set(String(headers?.['x-ratelimit-resource'] ?? 'core'), { limit, remaining, resetsAt })
  quotas.set(key, known)
}

/**
 * GitHub refused for now, with the 403 it also gives who may not ask at all, or the 422 of a request
 * that is wrong. Where no header tells them apart, its words do.
 */
export function isQuotaSpent(error: unknown): boolean {
  const { status, message, response } = (error ?? {}) as FailedRequest
  if (status === 429 || TOO_FAST.test(message ?? '')) return true
  const { 'x-ratelimit-remaining': remaining, 'retry-after': wait } = response?.headers ?? {}
  return status === 403 && (Number(remaining ?? 1) === 0 || wait !== undefined)
}

/**
 * When what can wait may ask an account's repositories again, or null when it may now. What is left
 * of an hour then is for reviews and for people who wait: a request too many is not refused by
 * Octokit but sleeps until the hour is over.
 */
export function pausedUntil(account: string, now = Date.now()): Date | null {
  const spent = [...(quotas.get(account.toLowerCase())?.values() ?? [])].filter(
    ({ limit, remaining, resetsAt }) => resetsAt > now && remaining < limit * QUOTA_RESERVE,
  )
  return spent.length > 0 ? new Date(Math.max(...spent.map(({ resetsAt }) => resetsAt))) : null
}
