import type { Clock } from '../types'

const LONGEST_FRAME = 0.034

/** Runs `onFrame` while it says something moves, sleeps until the next plan, and stops in a hidden tab. */
export function newClock(isStill: boolean, onFrame: (seconds: number, now: number) => boolean) {
  let plans: { at: number; act: () => void }[] = []
  let frame = 0
  let nap: ReturnType<typeof setTimeout> | undefined
  let last = 0

  const pause = () => {
    cancelAnimationFrame(frame)
    clearTimeout(nap)
    frame = 0
  }

  const tick = () => {
    frame = 0
    const now = performance.now()
    const seconds = Math.min(LONGEST_FRAME, Math.max(0.001, (now - last) / 1000))
    last = now
    const due = plans.filter((plan) => plan.at <= now)
    plans = plans.filter((plan) => plan.at > now)
    for (const { act } of due) act()
    const isMoving = onFrame(seconds, now)
    if (frame) return
    if (isMoving) {
      frame = requestAnimationFrame(tick)
      return
    }
    const next = Math.min(...plans.map((plan) => plan.at))
    if (Number.isFinite(next)) nap = setTimeout(run, Math.max(0, next - now))
  }

  const run = () => {
    if (frame || document.hidden || isStill) return
    clearTimeout(nap)
    last = performance.now()
    frame = requestAnimationFrame(tick)
  }

  const onVisibility = () => (document.hidden ? pause() : run())
  document.addEventListener('visibilitychange', onVisibility)

  return {
    run,
    later: (ms, act) => {
      plans.push({ at: performance.now() + ms, act })
      run()
    },
    stop: () => {
      pause()
      plans = []
      document.removeEventListener('visibilitychange', onVisibility)
    },
  } satisfies Clock
}
