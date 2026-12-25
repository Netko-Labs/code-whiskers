import { useBlocker } from '@tanstack/react-router'
import { useCallback, useEffect, useId } from 'react'
import type { LeaveQuestion } from '../types'
import { useLeaveStore } from './use-leave-store'

/** Holds a link, a key or the back button up while something is unsaved. The browser asks for a tab. */
export function useLeaveQuestion(isDirty: boolean): LeaveQuestion {
  const id = useId()
  useEffect(() => (isDirty ? useLeaveStore.getState().add(id) : undefined), [id, isDirty])

  const blocker = useBlocker({
    // A filter or an anchor of the same page leaves nothing behind.
    shouldBlockFn: useCallback(
      ({ current, next }) =>
        isDirty && current.pathname !== next.pathname && useLeaveStore.getState().isAsking(id),
      [id, isDirty],
    ),
    enableBeforeUnload: isDirty,
    withResolver: true,
  })
  return {
    isAsked: blocker.status === 'blocked',
    stay: () => blocker.reset?.(),
    leave: () => blocker.proceed?.(),
  }
}
