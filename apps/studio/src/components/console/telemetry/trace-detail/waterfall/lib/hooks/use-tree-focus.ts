import { type KeyboardEvent, useEffect, useRef } from 'react'
import { useListEntry } from '@/components/shared/data-list'
import type { TreeFocus, WaterfallRow } from '../types'
import { treeMove } from '../utils'

type TreeActions = {
  toggle: (row: WaterfallRow) => void
  select: (spanId: string | undefined) => void
}

function itemsIn(tree: HTMLElement | null): HTMLElement[] {
  return [...(tree?.querySelectorAll<HTMLElement>('[role="treeitem"]') ?? [])]
}

/** One tab stop for the whole tree: the line in focus, else the selected one, else the first. */
function holdTabStop(items: HTMLElement[]) {
  const stop =
    items.find((item) => item === document.activeElement) ??
    items.find((item) => item.ariaSelected === 'true') ??
    items[0]
  for (const item of items) item.tabIndex = item === stop ? 0 : -1
}

const enter = (tree: HTMLElement) =>
  itemsIn(tree)
    .find(({ tabIndex }) => tabIndex === 0)
    ?.focus()

export function useTreeFocus(rows: WaterfallRow[], actions: TreeActions): TreeFocus {
  const treeRef = useRef<HTMLDivElement>(null)
  useEffect(() => holdTabStop(itemsIn(treeRef.current)))
  useListEntry(treeRef, enter)

  return {
    treeRef,
    onKeyDown: (event: KeyboardEvent<HTMLElement>) => {
      if (event.target !== event.currentTarget) return
      if (event.metaKey || event.ctrlKey || event.altKey) return
      const items = itemsIn(treeRef.current)
      const index = items.indexOf(event.currentTarget)
      const row = rows[index]
      const move = treeMove(rows, index, event.key)
      if (!row || !move) return
      event.preventDefault()
      if (move.kind === 'toggle') actions.toggle(row)
      else if (move.kind === 'select') actions.select(row.key)
      else {
        items[move.index]?.focus()
        holdTabStop(items)
      }
    },
  }
}
