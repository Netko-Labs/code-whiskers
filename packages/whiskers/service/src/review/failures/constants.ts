import type { FailureKind } from './types'

export const SLOW_ERROR_NAMES: ReadonlySet<string> = new Set(['TimeoutError', 'AbortError'])
/** Connections that never opened; the AI SDK wraps the other kinds and passes these on bare. */
export const OFFLINE_CODES: ReadonlySet<string> = new Set([
  'ENOTFOUND',
  'EAI_AGAIN',
  'ENETUNREACH',
  'EHOSTUNREACH',
])
export const GITHUB_ERROR_NAMES: ReadonlySet<string> = new Set([
  'HttpError',
  'GraphqlResponseError',
])

export const FAILURE_REASON: Record<FailureKind, string> = {
  slow: 'the model did not answer in time',
  busy: "the model's provider is busy or unreachable",
  limited: "the model's provider takes no more requests for now, or its quota is used up (429)",
  key: "the model's key is missing or was refused",
  credit: "the account behind the model's key is out of credit",
  forbidden:
    "the model's provider refused the request (403): the key may not use this model, or a filter objected",
  refused: "the model's provider refused the request",
  unreadable: "the model's answer could not be read",
  github_down: 'GitHub did not answer',
  github_refused: 'GitHub refused a request for it',
  unknown: 'something broke on the server',
}
