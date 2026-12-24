import { useCallback, useState } from 'react'
import { signIn } from '@/integrations/auth'
import { useSyncOnVisible } from '@/shared/dom-events'
import type { SignInSearch } from '../../../../shared/return-path'
import type { SignInState } from '../types'
import { failureText, signInRequest } from '../utils'
import { SIGN_IN_NOT_STARTED } from '../values'

/** Leaves for GitHub, which comes back to this page; the page then moves on or says what happened. */
export function useSignIn(search: SignInSearch): SignInState {
  const [isLeaving, setLeaving] = useState(false)
  const [hasFailed, setFailed] = useState(false)

  // The browser's Back button restores this page as it was left: still on its way out.
  useSyncOnVisible(useCallback(() => setLeaving(false), []))

  const continueWithGithub = async () => {
    setLeaving(true)
    setFailed(false)
    const isUnderway = await signIn
      .social(signInRequest(search))
      .then((result) => !result.error)
      .catch(() => false)
    if (isUnderway) return
    setLeaving(false)
    setFailed(true)
  }

  return {
    isLeaving,
    failure: hasFailed ? SIGN_IN_NOT_STARTED : isLeaving ? null : failureText(search.error),
    continueWithGithub: () => void continueWithGithub(),
  }
}
