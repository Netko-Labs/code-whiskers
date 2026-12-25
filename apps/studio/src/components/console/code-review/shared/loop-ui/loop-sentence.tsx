import { CodeText } from '@/components/shared/prose'
import { useMinute } from '@/shared/format-date'
import { loopSentence } from '../review-model'
import type { LoopSentenceProps } from './lib'

/** Where the loop stands and who moves next. */
export function LoopSentence({ facts, isPaused }: LoopSentenceProps) {
  const now = useMinute()
  return <CodeText className="text-foreground">{loopSentence({ facts, isPaused, now })}</CodeText>
}
