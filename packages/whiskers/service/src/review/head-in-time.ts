import { GITHUB_ANSWER_MS } from './constants'
import { fetchPrHead, type PrHead, type PrRef } from './github'

/**
 * The head for someone who is waiting. Octokit retries a 5xx for 14 seconds, sleeps out a rate
 * limit for up to an hour and never gives up on a silent connection.
 */
export async function fetchHeadInTime(ref: PrRef): Promise<PrHead> {
  let timer: ReturnType<typeof setTimeout> | undefined
  const deadline = new Promise<never>((_, reject) => {
    timer = setTimeout(
      () => reject(new Error(`no answer from GitHub in ${GITHUB_ANSWER_MS / 1_000}s`)),
      GITHUB_ANSWER_MS,
    )
  })
  return await Promise.race([fetchPrHead(ref), deadline]).finally(() => clearTimeout(timer))
}
