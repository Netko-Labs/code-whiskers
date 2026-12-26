import { isDeletion, oldPathOf, pathOf, readSection, sectionsOf } from '../chunk'
import { fetchDeltaDiff, placeAfter } from '../delta'
import type { PrRef } from '../github'
import { isAnswered } from '../settle'
import type { PriorThread } from '../types'
import { MAX_COMPARED_COMMITS } from './constants'
import type { PullRequestReading } from './types'

/**
 * GitHub leaves a conversation with the name its file had when it began. One that somebody settled
 * is looked for in the file by its new name, or they would have to settle it once more. After a
 * force-push only the pull request's own diff still tells that name, and the line is lost.
 */
export async function inRenamedFiles(
  ref: PrRef,
  headSha: string,
  threads: PriorThread[],
  { diff, delta }: Pick<PullRequestReading, 'diff' | 'delta'>,
): Promise<PriorThread[]> {
  // A diff names a deleted file too. Rewritten since the base branch, a renamed one is there as two.
  const present = sectionsOf(diff).filter((section) => !isDeletion(readSection(section).header))
  const files = new Set(present.map(pathOf))
  const names = new Map(present.map((section) => [oldPathOf(section), pathOf(section)]))
  const isLost = (thread: PriorThread) => isAnswered(thread) && !files.has(thread.path)
  const commits = new Set(threads.filter(isLost).flatMap(({ countedOn }) => countedOn ?? []))
  const since = new Map(
    await Promise.all(
      [...commits].slice(-MAX_COMPARED_COMMITS).map(async (commit) => {
        if (commit === delta?.from && delta.raw !== null) return [commit, delta.raw] as const
        const push = await fetchDeltaDiff(ref, commit, headSha).catch(() => null)
        return [commit, push?.raw ?? ''] as const
      }),
    ),
  )
  return threads.map((thread) => {
    if (!isLost(thread)) return thread
    const { file, line } = placeAfter(
      since.get(thread.countedOn ?? '') ?? '',
      thread.path,
      thread.line,
    )
    if (files.has(file)) return { ...thread, path: file, line }
    const name = names.get(thread.path)
    return name ? { ...thread, path: name, line: null } : thread
  })
}
