import { createLogger } from '@code-whiskers/logger'
import { CheckRerunEventSchema } from '@code-whiskers/whiskers-domain'
import { rerunCheck } from '@code-whiskers/whiskers-service'

const logger = createLogger('whiskers-webhooks')

/** Re-run on our check, or on every check of a commit. Any other news about checks is ignored. */
export async function handleCheckRerun(raw: string) {
  const event = CheckRerunEventSchema.safeParse(JSON.parse(raw))
  if (!event.success) return { ok: true }
  const request = await rerunCheck(event.data)
  if (request) logger.info({ repo: event.data.repository.full_name, ...request }, 'check re-run')
  return { ok: true, ...(request && { review: request.state }) }
}
