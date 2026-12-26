import { type SignInSearch, signInUrl } from '../../../shared/return-path'
import type { SignInRequest } from './types'
import {
  EXPIRED_SIGN_IN_CODES,
  GITHUB_ACCOUNT_PICKER,
  SIGN_IN_AS_OTHER,
  SIGN_IN_CANCELLED,
  SIGN_IN_ENDED,
  SIGN_IN_EXPIRED,
  SIGN_IN_FAILED,
  SIGN_IN_HINT,
  SIGN_IN_NOT_SET_UP,
  SIGN_IN_NOT_STARTED,
} from './values'

/** GitHub signs in whoever it last knew, unless it is told to ask. */
export function signInRequest({ redirect, account }: SignInSearch): SignInRequest {
  const url = signInUrl({ redirect, account })
  return {
    provider: 'github',
    callbackURL: url,
    errorCallbackURL: url,
    ...(account && { additionalParams: GITHUB_ACCOUNT_PICKER }),
  }
}

/** What stands under the button while nothing failed: why they are here, if they were in. */
export function captionOf({ account, ended }: SignInSearch): string {
  if (account) return SIGN_IN_AS_OTHER
  return ended ? SIGN_IN_ENDED : SIGN_IN_HINT
}

/** Why nobody was sent to GitHub: without a client id and secret, studio has no such provider. */
export function startFailureText(code?: string): string {
  return code === 'PROVIDER_NOT_FOUND' ? SIGN_IN_NOT_SET_UP : SIGN_IN_NOT_STARTED
}

/** better-auth and GitHub report codes; a person gets what happened and what to do. */
export function failureText(code: string | undefined): string | null {
  if (!code) return null
  if (code === 'access_denied') return SIGN_IN_CANCELLED
  return EXPIRED_SIGN_IN_CODES.has(code) ? SIGN_IN_EXPIRED : SIGN_IN_FAILED
}
