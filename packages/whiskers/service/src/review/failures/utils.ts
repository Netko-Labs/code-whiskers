import { APICallError, LoadAPIKeyError, NoObjectGeneratedError, RetryError } from 'ai'
import { AgentRunError, isRefusedKey, ReviewProviderError } from '../providers'
import { isTransient } from '../retry'
import { FAILURE_REASON, GITHUB_ERROR_NAMES, OFFLINE_CODES, SLOW_ERROR_NAMES } from './constants'
import type { FailureKind } from './types'

function isOffline(error: unknown): boolean {
  const { code } = (error ?? {}) as { code?: unknown }
  return typeof code === 'string' && OFFLINE_CODES.has(code)
}

export const isFromGithub = (error: unknown): boolean =>
  error instanceof Error && GITHUB_ERROR_NAMES.has(error.name)

/** What went wrong, by what whoever asked can do about it. */
export function failureKindOf(error: unknown): FailureKind {
  const cause = RetryError.isInstance(error) ? error.lastError : error
  const name = cause instanceof Error ? cause.name : ''
  if (SLOW_ERROR_NAMES.has(name)) return 'slow'
  if (isRefusedKey(cause) || LoadAPIKeyError.isInstance(cause)) return 'key'
  if (NoObjectGeneratedError.isInstance(cause)) return 'unreadable'
  if (cause instanceof ReviewProviderError) return cause.isTransient ? 'busy' : 'refused'
  if (isFromGithub(cause)) return isTransient(cause) ? 'github_down' : 'github_refused'
  if (isOffline(cause)) return 'busy'
  if (!APICallError.isInstance(cause)) return 'unknown'
  if (cause.statusCode === 401) return 'key'
  if (cause.statusCode === 402) return 'credit'
  if (cause.statusCode === 403) return 'forbidden'
  if (cause.statusCode === 429) return 'limited'
  return isTransient(cause) ? 'busy' : 'refused'
}

/**
 * Never a foreign error's own message: a provider's can quote the key, GitHub's says nothing to a
 * reader. The reviewer's own errors are worded for whoever reads the pull request.
 */
export function failureReasonOf(error: unknown): string {
  const isOurs = error instanceof ReviewProviderError || error instanceof AgentRunError
  return isOurs ? error.message : FAILURE_REASON[failureKindOf(error)]
}

/** It came, it was paid for, and nothing can be done with it: no stall that asking later gets past. */
export const isUselessAnswer = (error: unknown): boolean =>
  error instanceof AgentRunError || failureKindOf(error) === 'unreadable'
