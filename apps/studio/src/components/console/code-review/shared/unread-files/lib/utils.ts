import { countOf } from '@/components/shared/stats'
import { isOver, isReaderNamed, isReadNextTime, type LoopFacts } from '../../review-model'
import type { UnreadGroup } from './types'

/** Every finding is dealt with, and what keeps it from merging is what no model read. */
export const isLeftToRead = ({ standing, toFix, unread }: LoopFacts): boolean =>
  (standing === 'needs_human' || standing === 'needs_changes') && toFix === 0 && unread.length > 0

/** One too long is left out of every review; one the model failed on is in the next again. */
export function unreadGroups(facts: LoopFacts): UnreadGroup[] {
  const isSaid = isOver(facts) || isReaderNamed(facts)
  const later = facts.unread.filter(isReadNextTime)
  const never = facts.unread.filter((file) => !isReadNextTime(file))
  const why = never.every(({ reason }) => reason === 'too_long')
    ? 'Too long for any review'
    : 'No review reads all of it'
  const them = never.length === 1 ? 'it' : 'them'
  return [
    {
      title:
        never.length === 1 ? 'Nobody read this file' : `Nobody read these ${never.length} files`,
      description: isSaid ? `${why}.` : `${why}: a person reads ${them} before this merges.`,
      files: never,
    },
    {
      title: `${countOf(later.length, 'file')} not read yet`,
      description: isSaid
        ? 'The model did not answer.'
        : 'The model did not answer. The next review tries again.',
      files: later,
    },
  ].filter((group) => group.files.length > 0)
}
