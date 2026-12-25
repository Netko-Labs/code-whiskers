import { whiskersEnvConfig } from '@code-whiskers/whiskers-config'
import { commentIdOf, fetchBotThreads, type PriorThread, type PrRef } from '../review'

/** The conversation a finding's comment opened, as GitHub has it now. */
export async function fetchThread(ref: PrRef, threadId: number): Promise<PriorThread | undefined> {
  const threads = await fetchBotThreads(ref, whiskersEnvConfig.github.botHandle)
  return threads.find(({ url }) => commentIdOf(url) === String(threadId))
}
