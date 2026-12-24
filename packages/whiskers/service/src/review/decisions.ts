import { createLogger } from '@code-whiskers/logger'
import { whiskersEnvConfig } from '@code-whiskers/whiskers-config'
import type { AskInsider, PrRef } from './github'
import { dropStudioCache } from './studio-client'
import { readSuppressions } from './suppressions'
import { fetchBotThreads } from './threads'
import type { Decisions, PriorThread } from './types'

const logger = createLogger('whiskers-review')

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
  return {
    threads: threads?.map((thread) => asConsoleSays(thread, isWhole)) ?? null,
    suppressions: listed?.suppressions ?? null,
  }
}
