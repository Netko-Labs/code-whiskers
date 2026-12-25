import { afterEach, beforeEach, describe, expect, mock, spyOn, test } from 'bun:test'
import { createHmac } from 'node:crypto'
import { whiskersEnvConfig } from '@code-whiskers/whiskers-config'
import * as service from '@code-whiskers/whiskers-service'
import { webhookRoutes } from '../src/routes/webhooks'

const SECRET = 'webhook-test-secret'
const TOLD = { owner: 'acme-labs', repo: 'storefront', prNumber: 7 }
const CURRENT = { owner: 'acme', repo: 'shop', prNumber: 7 }

const { botHandle } = whiskersEnvConfig.github
const person = { login: 'ana', type: 'User' }
const repository = { id: 900, name: TOLD.repo, owner: { login: TOLD.owner } }
const EVENTS = {
  issue_comment: {
    action: 'created',
    issue: { number: TOLD.prNumber, pull_request: {} },
    comment: { id: 1, body: `@${botHandle} ignore`, author_association: 'MEMBER', user: person },
    repository,
  },
  pull_request_review_thread: {
    action: 'resolved',
    thread: { comments: [{ user: { login: `${botHandle}[bot]` } }] },
    pull_request: { number: TOLD.prNumber },
    sender: person,
    repository,
  },
}

let named: ReturnType<typeof spyOn>
let mention: ReturnType<typeof spyOn>
let decided: ReturnType<typeof spyOn>

beforeEach(() => {
  whiskersEnvConfig.github.webhookSecret = SECRET
  named = spyOn(service, 'pullUnderCurrentName').mockResolvedValue(CURRENT)
  spyOn(service, 'readMention').mockResolvedValue({ author: 'ana', body: 'ignore', thread: null })
  mention = spyOn(service, 'runMention').mockResolvedValue()
  decided = spyOn(service, 'applyDecision').mockResolvedValue({ state: 'moved' })
})
afterEach(() => mock.restore())

const deliver = async (event: keyof typeof EVENTS): Promise<number> => {
  const body = JSON.stringify(EVENTS[event])
  const signature = createHmac('sha256', SECRET).update(body).digest('hex')
  const headers = { 'x-github-event': event, 'x-hub-signature-256': `sha256=${signature}` }
  const url = 'http://whiskers.test/webhooks/github'
  return (await webhookRoutes.handle(new Request(url, { method: 'POST', headers, body }))).status
}

describe('a webhook that names a repository otherwise than we do', () => {
  test('by a mention is answered under the name of now', async () => {
    expect(await deliver('issue_comment')).toBe(200)
    expect(named).toHaveBeenCalledWith(TOLD, repository.id)
    expect(service.readMention).toHaveBeenCalledWith(CURRENT, expect.anything())
    expect(mention).toHaveBeenCalledWith(CURRENT, expect.anything(), expect.anything())
  })

  test('by a resolved conversation has the verdict under the name of now weighed again', async () => {
    expect(await deliver('pull_request_review_thread')).toBe(200)
    expect(named).toHaveBeenCalledWith(TOLD, repository.id)
    expect(decided).toHaveBeenCalledWith(CURRENT)
  })

  test.each(['issue_comment', 'pull_request_review_thread'] as const)(
    'is a failed delivery while GitHub does not say which name counts: %s',
    async (event) => {
      named.mockRejectedValue(new Error('no answer from GitHub in 8s'))
      expect(await deliver(event)).toBe(500)
      expect(mention).not.toHaveBeenCalled()
      expect(decided).not.toHaveBeenCalled()
    },
  )
})
