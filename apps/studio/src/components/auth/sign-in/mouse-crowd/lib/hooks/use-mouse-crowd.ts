import { type RefObject, useLayoutEffect, useRef } from 'react'
import { usePrefersReducedMotion } from '@/shared/motion'
import type { Crowd, CrowdNews } from '../types'
import { startCrowd } from '../utils'

/** Before the first paint, so the box is on its tiles when it is seen. */
export function useMouseCrowd(
  canvasRef: RefObject<HTMLCanvasElement | null>,
  boxRef: RefObject<HTMLElement | null>,
  { isLeaving, hasFailed }: CrowdNews,
) {
  const isStill = usePrefersReducedMotion()
  const crowd = useRef<Crowd | null>(null)
  const news = useRef<CrowdNews>({ isLeaving, hasFailed })

  useLayoutEffect(() => {
    const [canvas, box] = [canvasRef.current, boxRef.current]
    if (!canvas || !box) return
    crowd.current = startCrowd({ canvas, box, isStill, news: news.current })
    return () => {
      crowd.current?.stop()
      crowd.current = null
    }
  }, [canvasRef, boxRef, isStill])

  useLayoutEffect(() => {
    if (news.current.isLeaving === isLeaving && news.current.hasFailed === hasFailed) return
    news.current = { isLeaving, hasFailed }
    crowd.current?.tell(news.current)
  }, [isLeaving, hasFailed])
}
