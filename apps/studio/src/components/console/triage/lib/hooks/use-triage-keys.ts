import { useNavigate } from '@tanstack/react-router'
import { useCallback } from 'react'
import { usePageKeydown } from '../../../shared/page-keys'
import { ITEM_ID_ATTRIBUTE } from '../constants'
import type { TriageKeysInput } from '../types'
import { entryToOpen, itemPage, stepFrom } from '../utils'
import { LIST_KEYS } from '../values'
import { useOpenItem } from './use-open-item'

/** The item whose row has the focus. */
const focusedId = (): string | undefined =>
  document.activeElement?.closest(`[${ITEM_ID_ATTRIBUTE}]`)?.getAttribute(ITEM_ID_ATTRIBUTE) ??
  undefined

const rowOf = (id: string): HTMLElement | null =>
  document.querySelector(`[${ITEM_ID_ATTRIBUTE}="${CSS.escape(id)}"]`)

const isControl = (target: EventTarget | null) =>
  target instanceof Element && target.closest('a, button') !== null

/**
 * j and k walk the list from anywhere, and enter opens the page of what is open. With the focus in
 * the list its own keys have moved that by now, and what is open follows it. From outside they take
 * it there: it may be on a link, which enter would follow instead.
 */
export function useTriageKeys({ entries, open, selected }: TriageKeysInput): void {
  const { id: openId, place } = open
  const navigate = useNavigate()
  const show = useOpenItem()

  usePageKeydown(
    useCallback(
      (event) => {
        const focused = focusedId()
        if (event.key === 'Enter') {
          const opened = entryToOpen({ entries, selected }, focused)
          const page = opened && itemPage(opened.item)
          if (!page || (!focused && isControl(event.target))) return
          event.preventDefault()
          void navigate(page)
          return
        }
        const step = LIST_KEYS[event.key]
        if (step === undefined || (!focused && step === 0)) return
        const next = focused ?? stepFrom(entries, { id: openId, place }, step)
        if (!next) return
        if (!focused) rowOf(next)?.focus({ preventScroll: true })
        if (next === openId) return
        event.preventDefault()
        show(next)
      },
      [entries, openId, place, selected, navigate, show],
    ),
  )
}
