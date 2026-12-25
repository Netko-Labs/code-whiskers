import { UNLISTED_FILES } from '@code-whiskers/studio-domain'
import { countOf } from '@/components/shared/stats'
import { isOver, isReaderNamed, isReadNextTime, unreadFilesOf } from '../../review-model'
import { isCurrent, type ReviewThread } from '../../review-thread'
import type { UnreadGroup } from './types'

/** Every finding is dealt with, and what keeps it from merging is what no model read. */
export function isLeftToRead(thread: Pick<ReviewThread, 'basis' | 'facts'>): boolean {
  const { standing, toFix, unread } = thread.facts
  const isHeld = standing === 'needs_human' || standing === 'needs_changes'
  return isCurrent(thread) && isHeld && toFix === 0 && unread.length > 0
}

/**
 * One too long is left out of every review; one the model failed on is in the next again. What an
 * older push left unread is history: nobody has to do anything about it.
 */
export function unreadGroups({
  basis,
  facts,
}: Pick<ReviewThread, 'basis' | 'facts'>): UnreadGroup[] {
  if (!basis) return []
  const isNow = isCurrent({ basis, facts })
  const isAsked = isNow && !isOver(facts)
  const isSaid = !isAsked || isReaderNamed(facts)
  const unread = isNow ? facts.unread : unreadFilesOf(basis)
  const later = unread.filter(isReadNextTime)
  const never = unread.filter((file) => !isReadNextTime(file))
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
      isListable: isAsked && never.every(({ file }) => file !== UNLISTED_FILES),
    },
    {
      title: `${countOf(later.length, 'file')} not read${isNow ? ' yet' : ''}`,
      description: isSaid
        ? 'The model did not answer.'
        : 'The model did not answer. The next review tries again.',
      files: later,
      isListable: false,
    },
  ].filter((group) => group.files.length > 0)
}
