import { askInsider, type GithubActor, type PrRef } from '../review'
import { GITHUB_ANSWER_MS } from '../review/constants'
import { inTime } from '../review/in-time'

/**
 * Whether a mention is heard: answers and fixes spend money, so only an insider's is. Throws while
 * GitHub does not say who its author is, so that the event is delivered again.
 */
export const mayCommand = (ref: PrRef, author: GithubActor): Promise<boolean> =>
  inTime(askInsider(ref, author), GITHUB_ANSWER_MS)
