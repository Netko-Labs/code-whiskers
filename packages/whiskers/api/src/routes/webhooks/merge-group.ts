import { createLogger } from '@code-whiskers/logger'
import { MergeGroupEventSchema } from '@code-whiskers/whiskers-domain'
import { answerMergeQueue } from '@code-whiskers/whiskers-service'

const logger = createLogger('whiskers-webhooks')

/** The merge queue waits until every required check has answered on the commit it built. */
export async function handleMergeGroup(raw: string) {
  const event = MergeGroupEventSchema.safeParse(JSON.parse(raw))
  if (!event.success) {
    logger.warn({ err: event.error }, 'merge queue webhook not understood')
    return { ok: true }
  }
  if (event.data.action !== 'checks_requested') return { ok: true }
  try {
    return { ok: true, check: await answerMergeQueue(event.data) }
  } catch (error) {
    const { repository, merge_group: group } = event.data
    logger.warn({ repo: repository.full_name, ...group, err: error }, 'merge queue not answered')
    return { error: 'the merge queue still waits for its check' }
  }
}
