import type { ReviewCommit } from '../types'
import type { ReviewProvider, ReviewSession, SessionOnDemand } from './types'

/** The one session of a review, opened by whoever asks first: a checkout costs time and disk. */
export function sessionOnDemand(provider: ReviewProvider, target: ReviewCommit): SessionOnDemand {
  let opening: Promise<ReviewSession> | undefined
  return {
    open: () => {
      opening ??= provider.open(target)
      return opening
    },
    close: async () => {
      const session = await opening?.catch(() => undefined)
      await session?.close()
    },
  }
}
