import { splitHidden } from '../review'
import { NO_ANSWER, NO_ANSWER_REASONS } from './constants'

/** A refusal still arrives as a finished call, sometimes half a sentence in: never post that part. */
export function answerFrom(text: string, finishReason: string): string {
  const answer = splitHidden(text).said.trim()
  return answer && !NO_ANSWER_REASONS.has(finishReason) ? answer : NO_ANSWER
}
