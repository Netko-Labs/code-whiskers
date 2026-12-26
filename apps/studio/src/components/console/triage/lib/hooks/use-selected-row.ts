import { type RefObject, useEffect, useRef } from 'react'
import { isFocusIn } from '@/components/shared/data-list'
import { isFocusAdrift } from '@/shared/dom-events'
import { focusPage } from '../../../shared/page-focus'
import { ITEM_ID_ATTRIBUTE } from '../constants'

/**
 * j / k can move the selection while focus is elsewhere; the selected row stays in view. A decision
 * takes its own button along, and the keyboard goes on from the row that opened instead, or from the
 * page where what is open covers the rows. So does the focus on the row of what was open before:
 * Enter goes by it, and would open another item than the pane shows.
 */
export function useSelectedRow(selectedId: string | undefined): RefObject<HTMLDivElement | null> {
  const ref = useRef<HTMLDivElement>(null)
  const before = useRef(selectedId)

  useEffect(() => {
    const beforeId = before.current
    before.current = selectedId
    const row = ref.current?.querySelector<HTMLElement>('[data-selected="true"]')
    row?.scrollIntoView({ block: 'nearest' })
    if (beforeId === undefined || beforeId === selectedId) return
    const rowBefore = ref.current?.querySelector<HTMLElement>(
      `[${ITEM_ID_ATTRIBUTE}="${CSS.escape(beforeId)}"]`,
    )
    if (!isFocusAdrift() && !(rowBefore && isFocusIn(rowBefore))) return
    row?.focus({ preventScroll: true })
    if (isFocusAdrift()) focusPage()
  }, [selectedId])

  return ref
}
