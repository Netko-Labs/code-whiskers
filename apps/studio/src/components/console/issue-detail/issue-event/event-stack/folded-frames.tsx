import { cn } from '@code-whiskers/ui/lib/utils'
import { IconChevronRight } from '@tabler/icons-react'
import { useState } from 'react'
import { countOf } from '@/components/shared/stats'
import { firstShown, ShowMore } from '../../../shared/show-more'
import { FIRST_FRAMES, FOLD_LABEL, type FoldedFramesProps } from '../../lib'
import { FramePlace } from '../../shared/frame-place'

/** Frames nobody here can fix, or that the error above already shows. */
export function FoldedFrames({ frames, reason, isOpenAtFirst }: FoldedFramesProps) {
  const [isOpen, setOpen] = useState(isOpenAtFirst)
  const [isWhole, setWhole] = useState(!isOpenAtFirst)
  const shown = isWhole ? frames : frames.slice(0, firstShown(frames.length, FIRST_FRAMES))

  return (
    <li className="border-rule-soft border-b last:border-b-0">
      <button
        type="button"
        aria-expanded={isOpen}
        onClick={() => setOpen(!isOpen)}
        className="focus-ring-inset flex w-full items-center justify-between gap-2 px-4 py-1.5 pointer-coarse:py-2.5 text-left text-muted-foreground transition-colors duration-fast hover:bg-surface-hover hover:text-body"
      >
        {FOLD_LABEL[reason](countOf(frames.length, 'frame'))}
        <IconChevronRight
          aria-hidden
          stroke={1.75}
          className={cn(
            'size-3.5 shrink-0 transition-transform duration-fast',
            isOpen && 'rotate-90',
          )}
        />
      </button>
      {isOpen && (
        <div className="flex animate-enter flex-col gap-1 px-4 pb-2.5">
          <ol className="m-0 flex list-none flex-col gap-1 p-0">
            {shown.map((frame, index) => (
              <li key={index} className="flex min-w-0">
                <FramePlace frame={frame} />
              </li>
            ))}
          </ol>
          <ShowMore
            count={frames.length - shown.length}
            what="more"
            onShow={() => setWhole(true)}
          />
        </div>
      )}
    </li>
  )
}
