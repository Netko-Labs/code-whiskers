import type { Query } from '@tanstack/react-query'
import { isNoAnswer } from '@/integrations/observability'
import { ASK_AGAIN_MAX_MS, ASK_AGAIN_MS, CHANCES_MS } from '../constants'
import type { Outage, OutageWatch, OutageWatchOptions } from '../types'

const waitLonger = (asked: number): number =>
  Math.min(ASK_AGAIN_MAX_MS, ASK_AGAIN_MS * 1.5 ** asked)

const isUnread = ({ state }: Query): boolean =>
  state.fetchStatus === 'idle' && isNoAnswer(state.error)

/**
 * Follows the reads on screen. One that gets no answer raises a single question, what is wrong; as
 * long as something is, the question is asked again, and once it is over everything that failed is
 * read again. While reads are answered it asks nothing.
 */
export function watchOutages({
  queryClient,
  ask,
  onChange,
  waitMs = waitLonger,
  chancesMs = CHANCES_MS,
}: OutageWatchOptions): OutageWatch {
  const chancesUsed = new Map<string, number>()
  let outage: Outage | null = null
  let asked = 0
  let timer: ReturnType<typeof setTimeout> | undefined
  let isAsking = false
  let isStopped = false

  const usedBy = (query: Query): number => chancesUsed.get(query.queryHash) ?? 0

  const takesChance = (query: Query): boolean => {
    if (!isUnread(query) || usedBy(query) >= chancesMs.length) return false
    chancesUsed.set(query.queryHash, usedBy(query) + 1)
    return true
  }

  const question = async (): Promise<void> => {
    clearTimeout(timer)
    timer = undefined
    if (isAsking || isStopped) return
    isAsking = true
    const heard = await ask()
    isAsking = false
    if (isStopped) return

    const before = outage
    outage = heard
    onChange(heard)
    if (heard) {
      chancesUsed.clear()
      askIn(waitMs(asked))
      asked += 1
      if (!before || before === heard) return
    } else {
      asked = 0
    }
    void queryClient.refetchQueries({ type: 'active', predicate: before ? isUnread : takesChance })
  }

  function askIn(ms: number | undefined): void {
    if (ms === undefined || timer !== undefined || isAsking) return
    timer = setTimeout(question, ms)
  }

  const askNow = (): void => {
    if (outage) void question()
  }

  const unsubscribe = queryClient.getQueryCache().subscribe((event) => {
    const { query, type } = event
    if (type === 'removed') chancesUsed.delete(query.queryHash)
    if (type !== 'updated') return
    const { action } = event
    if (action.type === 'success') {
      chancesUsed.delete(query.queryHash)
      askNow()
    }
    if (action.type !== 'error' && action.type !== 'failed') return
    if (query.isActive() && isNoAnswer(action.error)) askIn(chancesMs[usedBy(query)])
  })

  return {
    askNow,
    stop: () => {
      isStopped = true
      clearTimeout(timer)
      unsubscribe()
    },
  }
}
