import { IssueCulprit } from '../../shared/issue-ui'
import type { IssuePlaceProps } from '../lib'
import { FramePlace } from '../shared/frame-place'

/** The event's own frame, down to the line; until it loads, what the issue was grouped by. */
export function IssuePlace({ frame, culprit }: IssuePlaceProps) {
  if (frame) {
    return (
      <span className="flex max-w-full items-baseline gap-1.5">
        {!frame.isInApp && <span className="shrink-0">In a library,</span>}
        <FramePlace frame={frame} />
      </span>
    )
  }
  if (!culprit) return null
  return <IssueCulprit culprit={culprit} className="max-w-full text-xs" />
}
