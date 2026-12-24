import { createLogger } from '@code-whiskers/logger'
import { whiskersEnvConfig } from '@code-whiskers/whiskers-config'
import { APICallError, LoadAPIKeyError, NoObjectGeneratedError, RetryError } from 'ai'
import {
  type Asked,
  isTransient,
  type PrRef,
  ReviewProviderError,
  replyWhereAsked,
} from '../review'
import {
  FAILURE_NEXT_STEP,
  FAILURE_REASON,
  GITHUB_ERROR_NAMES,
  KEY_ERROR_NAMES,
  NOT_DONE,
  OFFLINE_CODES,
  SLOW_ERROR_NAMES,
} from './constants'
import type { FailureKind, RequestKind } from './types'

const logger = createLogger('whiskers-mentions')

function isOffline(error: unknown): boolean {
  const { code } = (error ?? {}) as { code?: unknown }
  return typeof code === 'string' && OFFLINE_CODES.has(code)
}

/** What went wrong, by what whoever asked can do about it. */
function failureKindOf(error: unknown): FailureKind {
  const cause = RetryError.isInstance(error) ? error.lastError : error
  const name = cause instanceof Error ? cause.name : ''
  if (SLOW_ERROR_NAMES.has(name)) return 'slow'
  if (KEY_ERROR_NAMES.has(name) || LoadAPIKeyError.isInstance(cause)) return 'key'
  if (NoObjectGeneratedError.isInstance(cause)) return 'unreadable'
  if (cause instanceof ReviewProviderError) return cause.isTransient ? 'busy' : 'refused'
  if (GITHUB_ERROR_NAMES.has(name)) return isTransient(cause) ? 'github_down' : 'github_refused'
  if (isOffline(cause)) return 'busy'
  if (!APICallError.isInstance(cause)) return 'unknown'
  if (cause.statusCode === 401 || cause.statusCode === 403) return 'key'
  if (cause.statusCode === 402) return 'credit'
  return isTransient(cause) ? 'busy' : 'refused'
}

function howToRepeat(command: RequestKind): string {
  if (command === 'question') return 'ask again'
  if (command === 'ruling') return 'disagree again'
  return `ask again with \`@${whiskersEnvConfig.github.botHandle} ${command}\``
}

/**
 * Never a foreign error's own message: a provider's can quote the key, GitHub's says nothing to a
 * reader. The reviewer's own errors are worded for the pull request.
 */
function describeFailure(command: RequestKind, error: unknown): string {
  const { app } = whiskersEnvConfig
  const kind = failureKindOf(error)
  const reason = error instanceof ReviewProviderError ? error.message : FAILURE_REASON[kind]
  const settings = `[Settings](${new URL('/console/settings/general', app.webBaseUrl)})`
  const next = FAILURE_NEXT_STEP[kind]
    .replace('{again}', howToRepeat(command))
    .replace('{settings}', settings)
  return `${NOT_DONE[command]}: ${reason}. ${next}`
}

/** Says where it was asked that a request came to nothing, why, and what to do. Never throws. */
export async function tellFailure(
  ref: PrRef,
  asked: Asked,
  command: RequestKind,
  error: unknown,
  marker = '',
): Promise<void> {
  const words = `${describeFailure(command, error)}${marker}`
  await replyWhereAsked(ref, asked, words).catch((unsaid: unknown) => {
    logger.warn(
      { ...ref, command, err: unsaid instanceof Error ? unsaid.message : String(unsaid) },
      'failure not told on the pull request',
    )
  })
}
