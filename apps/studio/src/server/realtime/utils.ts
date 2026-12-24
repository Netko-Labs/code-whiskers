import type { RealtimeTopic } from '@code-whiskers/studio-domain'
import type { Announcer } from './types'

/**
 * Tells the first change at once, and what follows it at most once per pause: every message makes
 * a console refetch, and a storm of alerts is hundreds of changes within seconds.
 */
export function announcerOf(send: (topics: RealtimeTopic[]) => void, pauseMs: number): Announcer {
  const pending = new Set<RealtimeTopic>()
  let pause: ReturnType<typeof setTimeout> | undefined

  const flush = () => {
    pause = undefined
    if (pending.size === 0) return
    send([...pending])
    pending.clear()
    pause = setTimeout(flush, pauseMs)
  }

  return {
    announce(topics) {
      for (const topic of topics) pending.add(topic)
      if (!pause) flush()
    },
    stop: () => clearTimeout(pause),
  }
}
