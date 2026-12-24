import { countOf } from '@/components/shared/stats'
import type { MemoryNote } from '@/integrations/studio-api'
import { formatAgo } from '@/shared/format-date'
import type { ConsoleScope } from '../../../../shared/console-scope'
import type { NoteOrigin, NotePlace, NoteReads } from '../types'

export const placeOf = ({ repository, organization }: NotePlace): string =>
  repository ?? `Every repository in ${organization}`

/** The element that holds a note's text: what tells one row's buttons from the next row's. */
export const noteTextId = ({ id }: Pick<MemoryNote, 'id'>): string => `note-${id}`

/** Ends a sentence with where the console is looking; nothing while it looks everywhere. */
export const forScope = ({ value, repository, label }: ConsoleScope): string =>
  value ? ` for ${repository ?? label}` : ''

const WHISKERS = 'whiskers'

/** The reviewer signs its notes in lower case, as its GitHub account does. */
export const personOf = (name: string | null): string =>
  name === null ? 'Someone who left' : name === WHISKERS ? 'Whiskers' : name

function sourceOf({ source, sourceUrl }: MemoryNote): NoteOrigin['source'] {
  if (!sourceUrl) return null
  const number = /\/pull\/(\d+)/.exec(sourceUrl)?.[1]
  const pullRequest = number ? `#${number}` : 'a pull request'
  return {
    label: source === 'fix' ? `the fix in ${pullRequest}` : pullRequest,
    href: sourceUrl,
  }
}

/** Who wrote it or what taught it. */
export const originOf = (note: MemoryNote): NoteOrigin => ({
  who: personOf(note.authorName),
  source: sourceOf(note),
})

/** How much a note is used is how someone auditing memory tells signal from dead weight. */
export function readsOf(
  { uses, lastUsedAt }: Pick<MemoryNote, 'uses' | 'lastUsedAt'>,
  now = new Date(),
): NoteReads {
  if (uses === 0) return { count: 'Not read yet', last: null }
  return {
    count: countOf(uses, 'review'),
    last: lastUsedAt ? `last ${formatAgo(lastUsedAt, now)}` : null,
  }
}
