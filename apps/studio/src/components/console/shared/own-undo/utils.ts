import type { QueryClient } from '@tanstack/react-query'
import { type TriageItemRef, viewerQuery } from '@/integrations/studio-api'
import { formatNames } from '@/shared/format-names'
import { upperFirst } from '@/shared/letter-case'
import { readTriage } from '../console-data'
import { flashFailure } from '../flash'
import type { DecidedItem } from './types'

const SOMEBODY = 'somebody else'

/**
 * Who else decided about it since, by name. What they had decided before is still in the cache
 * until the console has read its own decision back, and is no news.
 */
export function decidedSince(
  queryClient: QueryClient,
  { ref, before }: DecidedItem,
): string | null {
  const viewer = queryClient.getQueryData(viewerQuery().queryKey)
  const record = readTriage(queryClient, ref)
  if (!viewer || !record?.decidedByUserId || record.decidedByUserId === viewer.id) return null
  if (record.updatedAt.getTime() === before?.updatedAt.getTime()) return null
  return record.decidedByName ?? SOMEBODY
}

/** The same for who has it: only the one it went to is kept, not who handed it on. */
export function handedOnSince(
  queryClient: QueryClient,
  ref: TriageItemRef,
  givenTo: string | null,
): string | null {
  return (readTriage(queryClient, ref)?.assigneeUserId ?? null) === givenTo ? null : SOMEBODY
}

export function leftNote(total: number, changedBy: string[]): string {
  const who = formatNames([...new Set(changedBy)])
  const undone = total - changedBy.length
  if (undone === 0) return `Not undone: ${who} changed ${total === 1 ? 'it' : 'them'} since.`
  return `Undone for ${undone} of ${total}. ${upperFirst(who)} changed the rest since.`
}

/** Takes back what is still one's own. What somebody else changed since stays, and is said. */
export function undoOwn<Item>(
  items: Item[],
  changedBy: (item: Item) => string | null,
  takeBack: (own: Item[]) => void,
): void {
  const others = items.flatMap((item) => changedBy(item) ?? [])
  if (others.length > 0) flashFailure(leftNote(items.length, others))
  const own = items.filter((item) => changedBy(item) === null)
  if (own.length > 0) takeBack(own)
}
