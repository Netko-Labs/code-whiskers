import { afterEach, expect, mock, test } from 'bun:test'
import { tellRulings } from '../src/review/recheck'
import { FIXED_MARKER } from '../src/review/render'
import { fakeGithub, httpError } from './support/github'
import { REF } from './support/pull-request'
import { priorThread } from './support/recheck'
import { threadUrl } from './support/threads'

const REPLY = 'POST /repos/{owner}/{repo}/pulls/{pull_number}/comments/{comment_id}/replies'

afterEach(() => {
  mock.restore()
})

test('a conversation GitHub does not let the bot close is told why, and is not called closed', async () => {
  const fake = fakeGithub({
    resolveReviewThread: () => {
      throw httpError(403, 'Resource not accessible by integration')
    },
    [REPLY]: { html_url: threadUrl(9) },
  })
  const ruling = { outcome: 'fixed', reason: 'Codes have six digits now.', proof: null } as const
  await tellRulings(REF, { headSha: 'abc1234def', round: 2 }, [{ thread: priorThread, ruling }])
  const [reply] = fake.to(REPLY)
  expect(reply?.body).toStartWith('Fixed in abc1234. Codes have six digits now.')
  expect(reply?.body).toContain('GitHub did not let CodeWhiskers resolve this conversation')
  expect(reply?.body).not.toContain(FIXED_MARKER)
})
