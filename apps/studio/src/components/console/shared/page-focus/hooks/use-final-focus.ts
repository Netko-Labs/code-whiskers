import { useCallback, useLayoutEffect, useRef } from 'react'
import { isFocusAdrift } from '@/shared/dom-events'
import { OPEN_DIALOG } from '../constants'
import { focusPage } from '../utils'

/**
 * `finalFocus` of a dialog that keys open: back to what had the focus, and to the page when nothing
 * had or a command has led to another one. A dialog it opened in turn keeps what it took.
 */
export function useFinalFocus(isOpen: boolean): () => boolean {
  const opener = useRef<Element | null>(null)

  useLayoutEffect(() => {
    if (isOpen) opener.current = isFocusAdrift() ? null : document.activeElement
  }, [isOpen])

  return useCallback(() => {
    if (document.activeElement?.closest(OPEN_DIALOG)) return false
    if (opener.current?.isConnected) return true
    focusPage()
    return false
  }, [])
}
