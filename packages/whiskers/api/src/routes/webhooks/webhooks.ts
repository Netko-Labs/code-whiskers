import { Elysia } from 'elysia'
import { handleCheckRerun } from './check-run'
import { CHECK_EVENTS, MENTION_EVENTS } from './constants'
import { handleMention } from './mention'
import { handlePullRequest } from './pull-request'
import { handleReviewThread } from './review-thread'
import { validSignature } from './signature'

async function answerTo(event: string | null, raw: string, delivery: string | null) {
  if (event === 'pull_request') return await handlePullRequest(raw)
  if (event === 'pull_request_review_thread') return handleReviewThread(raw)
  if (event && MENTION_EVENTS.has(event)) return await handleMention(event, raw, delivery)
  if (event && CHECK_EVENTS.has(event)) return await handleCheckRerun(raw)
  return { ok: true }
}

export const webhookRoutes = new Elysia({ name: 'webhooks', prefix: '/webhooks' })
  // ヽ(・∀・)ﾉ GitHub knocks — verify, ack fast, work async
  .post('/github', async ({ request, set }) => {
    const raw = await request.text()
    if (!validSignature(raw, request.headers.get('x-hub-signature-256'))) {
      set.status = 401
      return { error: 'invalid signature' }
    }
    const event = request.headers.get('x-github-event')
    const answer = await answerTo(event, raw, request.headers.get('x-github-delivery'))
    // Listed as a failed delivery, the event is asked for again and reaches the next worker.
    if ('error' in answer) set.status = 503
    return answer
  })
