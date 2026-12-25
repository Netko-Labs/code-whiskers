import { useRouter } from '@tanstack/react-router'
import { useEffect } from 'react'
import { isFocusAdrift } from '@/shared/dom-events'
import { PAGE_BODY_ID } from '../constants'
import { focusPage, letGoOfPage } from '../utils'

/**
 * What was pressed to get to a page goes with the one it stood on, and the keyboard would start over
 * at the top of the window. The new page takes the focus instead, and hands it on when its content
 * replaces its skeleton. The first page of a visit leaves it alone: there "Skip to content" is first.
 */
export function usePageFocus(): void {
  const router = useRouter()

  useEffect(() => {
    const page = document.getElementById(PAGE_BODY_ID)
    if (!page) return
    const takeFocus = () => {
      if (isFocusAdrift()) focusPage(page)
    }
    const replaced = new MutationObserver(takeFocus)
    const stopWatching = router.subscribe('onBeforeLoad', ({ pathChanged }) => {
      if (pathChanged) replaced.observe(page, { childList: true })
    })
    // Two addresses can share a page, as Inbox and Assigned do: nothing is replaced between them.
    const stopListening = router.subscribe('onRendered', ({ pathChanged, fromLocation }) => {
      if (fromLocation && pathChanged) takeFocus()
    })
    page.addEventListener('keydown', letGoOfPage, { capture: true })
    return () => {
      stopWatching()
      stopListening()
      replaced.disconnect()
      page.removeEventListener('keydown', letGoOfPage, { capture: true })
    }
  }, [router])
}
