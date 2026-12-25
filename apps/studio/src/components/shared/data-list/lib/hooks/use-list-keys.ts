import { useCallback, useRef } from 'react'
import type { DataListProps, ListKeys } from '../types'
import { entryOf } from '../utils'
import { useKeptPlace } from './use-kept-place'
import { useListEntry } from './use-list-entry'
import { useRovingFocus } from './use-roving-focus'
import { useWayBack } from './use-way-back'

/**
 * Everything the keyboard does with a list, for the element around its rows: into it, along it, and
 * still there when a row goes. Whoever draws rows of their own marks each `data-slot="data-row"`.
 */
export function useListKeys<List extends HTMLElement = HTMLDivElement>({
  hasOwnKeys = false,
}: Pick<DataListProps, 'hasOwnKeys'> = {}): ListKeys<List> {
  const ref = useRef<List>(null)
  const place = useKeptPlace(ref)
  const enter = useCallback((list: HTMLElement) => entryOf(list, place.current)?.focus(), [place])
  useListEntry(ref, enter, !hasOwnKeys)
  useWayBack(ref)
  return { 'data-slot': 'data-list', ref, onKeyDown: useRovingFocus(ref) }
}
