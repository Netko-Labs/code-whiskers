import { createPortal } from 'react-dom'
import { useConsoleStore } from '../use-console-store'
import type { TopbarSlotProps } from './lib'

/** Renders its children into the top bar's right side; at most one per page. */
export function TopbarActions({ children }: TopbarSlotProps) {
  const slot = useConsoleStore((s) => s.actionsSlot)
  return slot ? createPortal(children, slot) : null
}

/** A count or a live dot right after the page's name; evidence, so keep it to a word or a number. */
export function TopbarMeta({ children }: TopbarSlotProps) {
  const slot = useConsoleStore((s) => s.metaSlot)
  return slot ? createPortal(children, slot) : null
}
