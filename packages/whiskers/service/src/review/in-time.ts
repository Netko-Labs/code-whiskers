/**
 * GitHub's answer, or an error after `ms`. Octokit sleeps out a rate limit, for up to an hour, and a
 * silent connection for minutes; whoever waits for this has seconds.
 */
export async function inTime<T>(
  answer: Promise<T>,
  ms: number,
  late = `no answer from GitHub in ${ms / 1_000}s`,
): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined
  const deadline = new Promise<never>((_, reject) => {
    timer = setTimeout(() => reject(new Error(late)), ms)
  })
  return await Promise.race([answer, deadline]).finally(() => clearTimeout(timer))
}
