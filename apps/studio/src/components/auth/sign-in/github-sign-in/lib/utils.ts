import { type SignInSearch, signInUrl } from '../../../shared/return-path'
import type { SignInRequest } from './types'
import {
  EXPIRED_SIGN_IN_CODES,
  GITHUB_ACCOUNT_PICKER,
  SIGN_IN_CANCELLED,
  SIGN_IN_EXPIRED,
  SIGN_IN_FAILED,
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

/** better-auth and GitHub report codes; a person gets what happened and what to do. */
export function failureText(code: string | undefined): string | null {
  if (!code) return null
  if (code === 'access_denied') return SIGN_IN_CANCELLED
  return EXPIRED_SIGN_IN_CODES.has(code) ? SIGN_IN_EXPIRED : SIGN_IN_FAILED
}
