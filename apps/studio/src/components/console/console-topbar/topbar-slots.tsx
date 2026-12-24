import { cn } from '@code-whiskers/ui/lib/utils'
import { createPortal } from 'react-dom'
import { TONE_INK } from '@/components/shared/status'
import { useConsoleStore } from '../use-console-store'
import type { TopbarNoteProps, TopbarSlotProps } from './lib'

/** Renders its children into the top bar's right side; at most one per page. */
export function TopbarActions({ children }: TopbarSlotProps) {
  const slot = useConsoleStore((s) => s.actionsSlot)
  return slot ? createPortal(children, slot) : null
}

/** How many there are, right after the page's name. */
export function TopbarMeta({ children }: TopbarSlotProps) {
  const slot = useConsoleStore((s) => s.metaSlot)
  return slot ? createPortal(children, slot) : null
}

/** Words in the place of a count: "Live", "2 failing". A few, about the whole page. */
export function TopbarNote({ isTrouble = false, children }: TopbarNoteProps) {
  return (
    <TopbarMeta>
      <span className={cn('inline-flex font-sans', isTrouble && TONE_INK.error)}>{children}</span>
    </TopbarMeta>
  )
}
