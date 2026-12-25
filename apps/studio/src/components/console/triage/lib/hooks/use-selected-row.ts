import { type RefObject, useEffect, useRef } from 'react'
import { isFocusAdrift } from '@/shared/dom-events'
import { focusPage } from '../../../shared/page-focus'

/**
 * j / k can move the selection while focus is elsewhere; the selected row stays in view. A decision
 * takes its own button along, and the keyboard goes on from the row that opened instead, or from the
 * page where what is open covers the rows.
 */
export function useSelectedRow(selectedId: string | undefined): RefObject<HTMLDivElement | null> {
  const ref = useRef<HTMLDivElement>(null)
  const before = useRef(selectedId)

  useEffect(() => {
    const isNext = before.current !== undefined && before.current !== selectedId
    before.current = selectedId
    const row = ref.current?.querySelector<HTMLElement>('[data-selected="true"]')
    row?.scrollIntoView({ block: 'nearest' })
    if (!isNext || !isFocusAdrift()) return
    row?.focus({ preventScroll: true })
    if (isFocusAdrift()) focusPage()
  }, [selectedId])

  return ref
}
