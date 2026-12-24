import { ResponseError } from '@/integrations/observability'

const NO_ANSWER = 'the server did not answer. Try again in a moment.'
const SESSION_ENDED = 'your session ended. Sign in again.'

/** Ends a sentence like "Not saved: …": the server's own refusal, or that no answer came. */
export function failureReason(error: unknown): string {
  if (!(error instanceof ResponseError) || error.status >= 500) return NO_ANSWER
  return error.status === 401 ? SESSION_ENDED : error.message
}
