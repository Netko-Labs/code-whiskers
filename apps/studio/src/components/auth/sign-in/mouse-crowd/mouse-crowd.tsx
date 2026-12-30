import { useRef } from 'react'
import { type MouseCrowdProps, useMouseCrowd } from './lib'

/** The page behind the sign-in box: mice reading pushes. A picture, so nobody can press or hear it. */
export function MouseCrowd({ boxRef, isLeaving, hasFailed }: MouseCrowdProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  useMouseCrowd(canvasRef, boxRef, { isLeaving, hasFailed })

  return (
    <div aria-hidden="true">
      <canvas ref={canvasRef} className="absolute top-0 left-0 block" />
    </div>
  )
}
