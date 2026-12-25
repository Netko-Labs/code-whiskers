import { useEffect, useState } from 'react'
import type { Selection, SelectionAnchor, SelectionRequest } from '../types'
import { anchorOf, isSameAnchor, nextSelection } from '../utils'
import { useOpenItem } from './use-open-item'

/** The entry that is open. The address follows when another one opens than it names. */
export function useSelection(request: SelectionRequest): Selection {
  const show = useOpenItem()
  const [anchor, setAnchor] = useState<SelectionAnchor | null>(null)
  const selected = nextSelection(request, anchor)
  const next = anchorOf(request, selected)
  if (next && !isSameAnchor(next, anchor)) setAnchor(next)

  const { requestedId, isSettled } = request
  const selectedId = selected?.item.id
  const isLost = isSettled && requestedId !== undefined && requestedId !== selectedId
  useEffect(() => {
    if (isLost) show(selectedId)
  }, [isLost, selectedId, show])

  const seen = next ?? anchor
  return { selected, place: selected && seen ? seen.index : 0 }
}
