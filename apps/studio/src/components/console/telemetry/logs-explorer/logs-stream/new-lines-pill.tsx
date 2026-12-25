import { cn } from '@code-whiskers/ui/lib/utils'
import { IconArrowUp } from '@tabler/icons-react'
import { createPortal } from 'react-dom'
import { countOf } from '@/components/shared/stats'
import { LOG_PAGE_SIZE } from '@/integrations/whiskers'
import type { NewLinesPillProps } from './lib'

/**
 * What arrived while the reader was busy waits here instead of moving the lines under their eyes:
 * on top of the list while that is in sight, then under the toolbar. A phone's toolbar scrolls away.
 */
export function NewLinesPill({ count, isAway, toolbarFoot, onShow }: NewLinesPillProps) {
  if (count === 0) return null
  const pill = (
    <button
      type="button"
      onClick={onShow}
      className="focus-ring tap-area pointer-events-auto mt-2 inline-flex h-control-sm shrink-0 animate-enter-up items-center gap-1.5 rounded-full border border-border bg-popover px-3 font-medium text-2xs text-foreground tabular-nums shadow-overlay transition-colors hover:bg-surface-hover"
    >
      <IconArrowUp className="size-3" stroke={2} />
      {count >= LOG_PAGE_SIZE ? `${LOG_PAGE_SIZE}+ new lines` : countOf(count, 'new line')}
    </button>
  )

  return (
    <>
      {isAway && toolbarFoot && createPortal(pill, toolbarFoot)}
      <div
        className={cn(
          'pointer-events-none sticky top-2 z-20 flex h-0 justify-center',
          isAway && toolbarFoot && 'md:hidden',
        )}
      >
        {pill}
      </div>
    </>
  )
}
