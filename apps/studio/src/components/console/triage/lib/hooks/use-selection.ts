import { useEffect, useState } from 'react'
import { isJustRefused } from '@/integrations/own-writes'
import { useUntouched } from '@/shared/dom-events'
import { flashFailure } from '../../../shared/flash'
import type { LeftSelection, Selection, SelectionAnchor, SelectionRequest } from '../types'
import {
  anchorLeft,
  anchorOf,
  isSameAnchor,
  nextSelection,
  refusedEntry,
  wasOpenHere,
  writtenAs,
} from '../utils'
import { useOpenItem } from './use-open-item'

/** Set by an effect alone: a server that kept it would show one reader what another had open. */
let left: LeftSelection | null = null

/**
 * The entry that is open. The address follows when another one opens than it names, and leads back
 * where a decision was refused at once, before anybody pressed something about the next one.
 */
export function useSelection(request: SelectionRequest): Selection {
  const show = useOpenItem()
  const [anchor, setAnchor] = useState<SelectionAnchor | null>(() => anchorLeft(left, request))
  const selected = nextSelection(request, anchor)
  const next = anchorOf(request, selected, anchor)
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
  const refusedId = refusedEntry(entries, seen, ({ item }) => writtenAs(item).some(isJustRefused))
    ?.item.id
  const isUntouched = useUntouched(selectedId)
  useEffect(() => {
    if (refusedId && isUntouched.current) show(refusedId)
  }, [refusedId, isUntouched, show])

  return { selected, place: selected && seen ? seen.index : 0 }
}
