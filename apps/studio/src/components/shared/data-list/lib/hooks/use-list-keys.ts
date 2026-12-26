import { useCallback, useRef } from 'react'
import type { DataListProps, ListKeys } from '../types'
import { entryOf, isOpenRow } from '../utils'
import { useKeptPlace } from './use-kept-place'
import { useListEntry } from './use-list-entry'
import { useRovingFocus } from './use-roving-focus'
import { useWayBack } from './use-way-back'

const always = () => true

/**
 * Everything the keyboard does with a list, for the element around its rows: into it, along it, and
 * still there when a row goes. Whoever draws rows of their own marks each `data-slot="data-row"`.
 * A page with keys of its own acts on what is open, so there the focus never goes to another row by
 * itself: a teammate can take the row of what somebody still reads.
 */
export function useListKeys<List extends HTMLElement = HTMLDivElement>({
  hasOwnKeys = false,
}: Pick<DataListProps, 'hasOwnKeys'> = {}): ListKeys<List> {
  const ref = useRef<List>(null)
  const mayFocus = hasOwnKeys ? isOpenRow : always
  const place = useKeptPlace(ref, mayFocus)
  const enter = useCallback((list: HTMLElement) => entryOf(list, place.current)?.focus(), [place])
  useListEntry(ref, enter, !hasOwnKeys)
  useWayBack(ref, mayFocus)
  return { 'data-slot': 'data-list', ref, onKeyDown: useRovingFocus(ref) }
}
