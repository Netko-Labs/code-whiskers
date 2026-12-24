import { useCallback, useRef } from 'react'
import type { DataListProps, ListKeys } from '../types'
import { entryOf } from '../utils'
import { useKeptPlace } from './use-kept-place'
import { useListEntry } from './use-list-entry'
import { useRovingFocus } from './use-roving-focus'
import { useWayBack } from './use-way-back'

/** Everything the keyboard does with a list: into it, along it, and still there when a row goes. */
export function useListKeys({ hasOwnKeys = false }: Pick<DataListProps, 'hasOwnKeys'>): ListKeys {
  const ref = useRef<HTMLDivElement>(null)
  const place = useKeptPlace(ref)
  const enter = useCallback((list: HTMLElement) => entryOf(list, place.current)?.focus(), [place])
  useListEntry(ref, enter, !hasOwnKeys)
  useWayBack(ref)
  return { ref, onKeyDown: useRovingFocus(ref) }
}
