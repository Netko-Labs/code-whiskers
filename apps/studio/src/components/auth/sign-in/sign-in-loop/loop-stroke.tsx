import { arcBrush, CAT_FILL_ACCENT, ENSO_CENTER, ENSO_R } from '@code-whiskers/ui/brand'
import { useId } from 'react'
import { BRUSH_EASE, type LoopStrokeProps, REVEAL_WIDTH, revealPath, strokeDelay } from './lib'

/** One push, painted with the mark's own brush. */
export function LoopStroke({ round, index }: LoopStrokeProps) {
  // useId's colons would break the url(#…) reference.
  const mask = `cw-loop-${useId().replace(/[^\w-]/g, '')}`

  return (
    <>
      <mask id={mask}>
        <path
          d={revealPath(round.arc)}
          pathLength={1}
          stroke="#fff"
          strokeWidth={REVEAL_WIDTH}
          className="animate-draw [stroke-dasharray:1]"
          style={strokeDelay(index)}
        />
      </mask>
      <g mask={`url(#${mask})`} fill={CAT_FILL_ACCENT}>
        {arcBrush(ENSO_CENTER, ENSO_R, round.arc, round.weight, BRUSH_EASE).map((shape) => (
          <path key={shape} d={shape} />
        ))}
      </g>
    </>
  )
}
