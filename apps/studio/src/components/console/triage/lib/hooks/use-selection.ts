import { useEffect, useState } from 'react'
import { flashFailure } from '../../../shared/flash'
import type { LeftSelection, Selection, SelectionAnchor, SelectionRequest } from '../types'
import { anchorLeft, anchorOf, isSameAnchor, nextSelection, wasOpenHere } from '../utils'
import { useOpenItem } from './use-open-item'

/** Set by an effect alone: a server that kept it would show one reader what another had open. */
let left: LeftSelection | null = null

/** The entry that is open. The address follows when another one opens than it names. */
export function useSelection(request: SelectionRequest): Selection {
  const show = useOpenItem('correction')
  const [anchor, setAnchor] = useState<SelectionAnchor | null>(() => anchorLeft(left, request))
  const selected = nextSelection(request, anchor)
  const next = anchorOf(request, selected)
  if (next && !isSameAnchor(next, anchor)) setAnchor(next)

  const { entries, requestedId, isSettled, notHere } = request
  useEffect(() => {
    if (anchor) left = { anchor, order: entries.map(({ item }) => item.id) }
  }, [anchor, entries])

  const selectedId = selected?.item.id
  const isLost = isSettled && requestedId !== undefined && requestedId !== selectedId
  const lostNote = isLost && !wasOpenHere(request, anchor) ? notHere : null
  useEffect(() => {
    if (lostNote) flashFailure(lostNote)
  }, [lostNote])
  useEffect(() => {
    if (isLost) show(selectedId)
  }, [isLost, selectedId, show])

  const seen = next ?? anchor
  return { selected, place: selected && seen ? seen.index : 0 }
}
