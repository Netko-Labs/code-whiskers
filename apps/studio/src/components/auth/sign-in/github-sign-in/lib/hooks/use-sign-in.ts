import { useCallback, useState } from 'react'
import { signIn } from '@/integrations/auth'
import { useSyncOnVisible } from '@/shared/dom-events'
import type { SignInSearch } from '../../../../shared/return-path'
import type { SignInState } from '../types'
import { failureText, signInRequest, startFailureText } from '../utils'

/** Leaves for GitHub, which comes back to this page; the page then moves on or says what happened. */
export function useSignIn(search: SignInSearch): SignInState {
  const [isLeaving, setLeaving] = useState(false)
  const [startFailure, setStartFailure] = useState<string | null>(null)

  // The browser's Back button restores this page as it was left: still on its way out.
  useSyncOnVisible(useCallback(() => setLeaving(false), []))

  const continueWithGithub = async () => {
    setLeaving(true)
    setStartFailure(null)
    const refusal = await signIn
      .social(signInRequest(search))
      .then(({ error }) => error && startFailureText(error.code))
      .catch(() => startFailureText())
    if (!refusal) return
    setLeaving(false)
    setStartFailure(refusal)
  }

  return {
    isLeaving,
    failure: startFailure ?? (isLeaving ? null : failureText(search.error)),
    continueWithGithub: () => void continueWithGithub(),
  }
}
