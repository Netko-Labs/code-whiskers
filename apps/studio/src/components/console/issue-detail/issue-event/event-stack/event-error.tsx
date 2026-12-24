import { cn } from '@code-whiskers/ui/lib/utils'
import { useState } from 'react'
import { plural } from '../../../shared/issue-lifecycle'
import {
  type EventErrorProps,
  errorId,
  FIRST_FRAMES,
  frameGroupsOf,
  linkOf,
  stackDepth,
} from '../../lib'
import { LongText } from '../../shared/long-text'
import { ShowMore } from '../../shared/show-more'
import { EventFrame } from './event-frame'
import { FoldedFrames } from './folded-frames'

/** One error of the chain: how it is linked to the one above, what it said, and its own frames. */
export function EventError({ error, index, above, message }: EventErrorProps) {
  const { type, value, isHandled, mechanism, frames, totalFrames } = error
  const [isWhole, setWhole] = useState(false)
  const groups = frameGroupsOf(frames, above?.frames)
  const depth = stackDepth(groups, FIRST_FRAMES)
  const deeper = isWhole ? 0 : depth.deeper
  const firstOfOurs = groups.find((group) => group.kind === 'app')

  return (
    <section
      id={errorId(index)}
      tabIndex={-1}
      className={cn('scroll-mt-14 outline-none', above && 'border-border border-t')}
    >
      <header className="flex items-start justify-between gap-4 px-4 pt-3 pb-2.5">
        <div className="min-w-0 flex-1">
          {above && <span className="block text-muted-foreground">{linkOf(error)}</span>}
          {type && <span className="block font-semibold text-foreground">{type}</span>}
          <LongText>{value ?? (type ? '' : message)}</LongText>
        </div>
        {isHandled === false && (
          <span
            title={mechanism ? `Nothing caught it but the SDK, in ${mechanism}` : undefined}
            className="shrink-0 text-severity-error-ink"
          >
            Unhandled
          </span>
        )}
      </header>
      {groups.length > 0 && (
        <ol className="m-0 list-none border-rule-soft border-t p-0">
          {groups
            .slice(0, isWhole ? undefined : depth.shown)
            .map((group) =>
              group.kind === 'app' ? (
                <EventFrame key={group.index} frame={group.frame} isFirst={group === firstOfOurs} />
              ) : (
                <FoldedFrames
                  key={group.index}
                  frames={group.frames}
                  reason={group.reason}
                  isOpenAtFirst={!firstOfOurs && group.reason === 'library'}
                />
              ),
            )}
          {deeper > 0 && (
            <li className="px-4 py-1.5">
              <ShowMore count={deeper} what="more frames" onShow={() => setWhole(true)} />
            </li>
          )}
          {deeper === 0 && totalFrames > frames.length && (
            <li className="px-4 py-1.5 text-muted-foreground">
              {plural(totalFrames - frames.length, 'older frame')} not shown
            </li>
          )}
        </ol>
      )}
    </section>
  )
}
