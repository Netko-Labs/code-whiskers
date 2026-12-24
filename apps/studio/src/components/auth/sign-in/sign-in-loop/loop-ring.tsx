import {
  CAT_EXPRESSIONS,
  MOUSE_VIEWBOX_CROP,
  MouseBody,
  paletteStyle,
} from '@code-whiskers/ui/brand'
import { leaderPath, noteDelay, PULL_REQUEST, ROUNDS } from './lib'
import { LoopStroke } from './loop-stroke'

/** The mark, its ring painted shut one push at a time. */
export function LoopRing() {
  return (
    <svg
      viewBox={MOUSE_VIEWBOX_CROP}
      fill="none"
      className="block w-full overflow-visible"
      style={paletteStyle('dark', {})}
    >
      {ROUNDS.map((round, index) => (
        <LoopStroke key={round.label} round={round} index={index} />
      ))}
      <MouseBody spec={CAT_EXPRESSIONS.idle} animated={false} />
      <g className="stroke-ink-removed @max-2xl:hidden">
        {[PULL_REQUEST, ...ROUNDS].map(({ corner }, order) => (
          <path
            key={corner}
            d={leaderPath(corner)}
            vectorEffect="non-scaling-stroke"
            className="animate-enter"
            style={noteDelay(order)}
          />
        ))}
      </g>
    </svg>
  )
}
