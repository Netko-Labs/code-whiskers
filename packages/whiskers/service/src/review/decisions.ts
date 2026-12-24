import { createLogger } from '@code-whiskers/logger'
import { whiskersEnvConfig } from '@code-whiskers/whiskers-config'
import type { AskInsider, PrRef } from './github'
import { dropStudioCache } from './studio-client'
import { readSuppressions } from './suppressions'
import { fetchBotThreads } from './threads'
import type { Decisions, PriorThread } from './types'

const logger = createLogger('whiskers-review')
/** Which conversations were resolved when decisions were last counted, by pull request. */
const countedAs = new Map<string, ReadonlyMap<string | undefined, boolean>>()

const keyOf = (ref: PrRef) => `${ref.owner}/${ref.repo}#${ref.prNumber}`.toLowerCase()

/**
 * A thread the bot closed on the console's word is open again once the console takes that back, and
 * no earlier answer settles it. A dismissal missing from a list that is cut says nothing.
 */
function asConsoleSays(thread: PriorThread, isWhole: boolean): PriorThread {
  if (thread.consoleClosing !== 'closed') return thread
  if (!isWhole) return { ...thread, consoleClosing: undefined }
  return {
    ...thread,
    isResolved: false,
    downvotedBy: undefined,
    replies: [],
    remarks: [...(thread.remarks ?? []), ...thread.replies],
    isReopened: true,
  }
}

/**
 * What people decided so far, on GitHub and in the console, asked afresh. `ask` says whose word
 * counts; when it throws, nothing is known of the threads.
 */
export async function readDecisions(ref: PrRef, ask?: AskInsider): Promise<Decisions> {
  dropStudioCache('suppressions')
  const [threads, listed] = await Promise.all([
    fetchBotThreads(ref, whiskersEnvConfig.github.botHandle, ask).catch((error: unknown) => {
      logger.warn(
        { ...ref, err: error instanceof Error ? error.message : String(error) },
        'review threads unavailable',
      )
      return null
    }),
    readSuppressions(`${ref.owner}/${ref.repo}`),
  ])
  const isWhole = listed?.isWhole ?? false
  if (threads) countedAs.set(keyOf(ref), new Map(threads.map((one) => [one.id, one.isResolved])))
  return {
    threads: threads?.map((thread) => asConsoleSays(thread, isWhole)) ?? null,
    suppressions: listed?.suppressions ?? null,
  }
}

/**
 * Whether one of these conversations is otherwise than when decisions were last counted. Whoever
 * looks now and then misses what changed and changed back in between, while a merge or the console
 * had it counted. Says so once: counting it anew may be impossible, as after a newer push.
 */
export function isCountOutdated(
  ref: PrRef,
  threads: Pick<PriorThread, 'id' | 'isResolved'>[],
): boolean {
  const counted = countedAs.get(keyOf(ref))
  const isOutdated = threads.some(({ id, isResolved }) => counted?.get(id) === !isResolved)
  if (isOutdated) countedAs.delete(keyOf(ref))
  return isOutdated
}
