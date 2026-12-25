import { createLogger } from '@code-whiskers/logger'
import { CheckRerunEventSchema } from '@code-whiskers/whiskers-domain'
import { rerunCheck } from '@code-whiskers/whiskers-service'

const logger = createLogger('whiskers-webhooks')

/** Re-run on our check, or on every check of a commit. Any other news about checks is ignored. */
export async function handleCheckRerun(raw: string) {
  const event = CheckRerunEventSchema.safeParse(JSON.parse(raw))
  if (!event.success) return { ok: true }
  const reruns = await rerunCheck(event.data)
  const repo = event.data.repository.full_name
  for (const rerun of reruns) logger.info({ repo, ...rerun }, 'check re-run')
  const reviews = reruns.map(({ prNumber, state }) => ({ prNumber, state }))
  return { ok: true, ...(reviews.length > 0 && { reviews }) }
}
