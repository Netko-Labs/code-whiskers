import type { MotionSpec, MovingProps } from '../lib'

const mirrored = ({ type = 'rotate', values }: MotionSpec) =>
  type === 'rotate'
    ? values
        .split(';')
        .map((angle) => String(-Number(angle)))
        .join(';')
    : values

/** SMIL turns and scales around the origin, so the group carries it to `at`. */
export function Moving({ at: [x, y], motion, isMirrored = false, children }: MovingProps) {
  if (!motion) return children

  return (
    <g transform={`translate(${x} ${y})`}>
      <g>
        <animateTransform
          attributeName="transform"
          type={motion.type ?? 'rotate'}
          values={isMirrored ? mirrored(motion) : motion.values}
          keyTimes={motion.keyTimes}
          dur={motion.dur}
          repeatCount="indefinite"
        />
        <g transform={`translate(${-x} ${-y})`}>{children}</g>
      </g>
    </g>
  )
}
