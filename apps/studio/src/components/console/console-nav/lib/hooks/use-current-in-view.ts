import { useRouter } from '@tanstack/react-router'
import { type RefObject, useEffect, useRef } from 'react'
import { keepRevealed } from '@/shared/dom-events'

/**
 * The row of the open page can be out of sight: below the fold of a short window, also once the
 * projects are in, or after a jump by key. The router puts every scroller back to where it was as it
 * renders a page, so the row is looked for after that.
 */
export function useCurrentInView(): RefObject<HTMLDivElement | null> {
  const ref = useRef<HTMLDivElement>(null)
  const router = useRouter()

  useEffect(() => {
    const list = ref.current
    const scroller = list?.parentElement
    if (!scroller) return
    const reveal = () =>
      keepRevealed(scroller, list, () => list.querySelector('[aria-current="page"]'))
    let letGo = reveal()
    const stopListening = router.subscribe('onRendered', ({ pathChanged }) => {
      if (!pathChanged) return
      letGo()
      letGo = reveal()
    })
    return () => {
      stopListening()
      letGo()
    }
  }, [router])

  return ref
}
