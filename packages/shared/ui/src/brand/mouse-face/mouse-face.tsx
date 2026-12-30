import type { MouseFaceProps, Side } from '../lib'
import {
  CAT_FILL_ACCENT,
  CAT_FILL_INK,
  CAT_FILL_PAPER,
  FACE_CENTER,
  FACE_MOTIONS,
  FACES,
} from '../lib'
import { Moving } from './moving'

const SIDES: Side[] = ['left', 'right']
const LINE_WEIGHT = 48
const BROW_WEIGHT = 29

export function MouseFace({ expression, animated }: MouseFaceProps) {
  const face = FACES[expression]
  const motion = animated ? FACE_MOTIONS[expression] : undefined

  return (
    <Moving at={FACE_CENTER} motion={motion?.face}>
      <g fill={CAT_FILL_INK} strokeLinecap="round">
        {SIDES.map((side) => (
          <Moving key={side} at={face.ears[side].pivot} motion={motion?.ears?.[side]}>
            <path d={face.ears[side].d} fillRule="evenodd" />
          </Moving>
        ))}
        <path d={face.head} fill={CAT_FILL_PAPER} stroke={CAT_FILL_INK} strokeWidth={LINE_WEIGHT} />
        {SIDES.map((side) => (
          <Moving key={side} at={face.eyes[side].pivot} motion={motion?.eyes}>
            <path d={face.eyes[side].d} />
          </Moving>
        ))}
        <path d={face.nose} fill={CAT_FILL_ACCENT} />
        {SIDES.map((side) => (
          <Moving
            key={side}
            at={face.whiskers[side].pivot}
            motion={motion?.whiskers}
            isMirrored={side === 'right'}
          >
            {face.whiskers[side].d.map((d) => (
              <path key={d} d={d} />
            ))}
          </Moving>
        ))}
        <path d={face.chin} fill="none" stroke={CAT_FILL_INK} strokeWidth={LINE_WEIGHT} />
        {Object.values(face.brows).map((d) => (
          <path key={d} d={d} fill="none" stroke={CAT_FILL_INK} strokeWidth={BROW_WEIGHT} />
        ))}
      </g>
    </Moving>
  )
}
