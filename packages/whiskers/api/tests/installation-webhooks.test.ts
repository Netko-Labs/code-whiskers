import { afterAll, beforeEach, describe, expect, test } from 'bun:test'
import { createHmac } from 'node:crypto'
import { whiskersEnvConfig } from '@code-whiskers/whiskers-config'
import type {
  InstallationWebhook,
  MergeGroupEvent,
  PullRequestEvent,
} from '@code-whiskers/whiskers-domain'
import { fakeService } from './support/service'

const SECRET = 'webhook-test-secret'

interface Studio {
  approved: Set<number>
  known: Set<number>
  isSilent: boolean
  asked: number
  told: { path: string; body: unknown }[]
}
const studio: Studio = {
  approved: new Set(),
  known: new Set(),
  isSilent: false,
  asked: 0,
  told: [],
}
const server = Bun.serve({
  port: 0,
  async fetch(request) {
    const { pathname, searchParams } = new URL(request.url)
    if (studio.isSilent) return new Response('starting', { status: 502 })
    if (request.method === 'POST') {
      const body = (await request.json()) as { installationId: number }
      studio.told.push({ path: pathname.replace('/api/internal/', ''), body })
      studio.known.add(body.installationId)
      return Response.json({ ok: true })
    }
    studio.asked += 1
    const id = Number(searchParams.get('id'))
    return Response.json({ isApproved: studio.approved.has(id), isKnown: studio.known.has(id) })
  },
})

const reviewed: string[] = []
const mentioned: string[] = []
const queued: string[] = []
const renamed: string[] = []

await fakeService({
  hearNames: async ({ account }: InstallationWebhook) => {
    if (account) renamed.push(account.login)
  },
  receivePullRequest: async ({ repository }: PullRequestEvent) => {
    reviewed.push(`${repository.owner.login}/${repository.name}`)
    return null
  },
  runMention: async ({ owner, repo }: { owner: string; repo: string }) => {
    mentioned.push(`${owner}/${repo}`)
  },
  answerMergeQueue: async ({ repository }: MergeGroupEvent) => {
    queued.push(repository.full_name)
    return 'neutral'
  },
})
const { webhookRoutes } = await import('../src/routes/webhooks')

const before = {
  token: whiskersEnvConfig.app.internalToken,
  studioUrl: whiskersEnvConfig.app.webBaseUrl,
  secret: whiskersEnvConfig.github.webhookSecret,
}
afterAll(() => {
  whiskersEnvConfig.app.internalToken = before.token
  whiskersEnvConfig.app.webBaseUrl = before.studioUrl
  whiskersEnvConfig.github.webhookSecret = before.secret
  server.stop(true)
})

// Its answers are cached per installation for the life of the process, so each test is a new one.
let installationId = 1_000
beforeEach(() => {
  whiskersEnvConfig.app.internalToken = 'internal-test-token'
  whiskersEnvConfig.app.webBaseUrl = server.url.origin
  whiskersEnvConfig.github.webhookSecret = SECRET
  installationId += 1
  Object.assign(studio, { isSilent: false, asked: 0, told: [] })
  reviewed.length = 0
  mentioned.length = 0
  queued.length = 0
  renamed.length = 0
})

async function deliver(
  event: string,
  payload: object,
  status = 200,
): Promise<{ skipped?: string }> {
  const body = JSON.stringify(payload)
  const response = await webhookRoutes.handle(
    new Request('http://whiskers.test/webhooks/github', {
      method: 'POST',
      headers: {
        'x-github-event': event,
        'x-hub-signature-256': `sha256=${createHmac('sha256', SECRET).update(body).digest('hex')}`,
      },
      body,
    }),
  )
  expect(response.status).toBe(status)
  return (await response.json()) as { skipped?: string }
}

const ACCOUNT = { id: 77, login: 'mallory', type: 'User' }
const pushed = () => ({
  action: 'synchronize',
  number: 3,
  installation: { id: installationId },
  repository: { name: 'api', owner: ACCOUNT },
  sender: { login: 'someone-at-work' },
})

describe('a pull request from an installation nobody approved', () => {
  test('is not reviewed, and studio hears whose it is', async () => {
    expect((await deliver('pull_request', pushed())).skipped).toContain('approve')
    expect(reviewed).toEqual([])
    expect(studio.told).toEqual([
      {
        path: 'installations',
        body: {
          installationId,
          account: { id: 77, login: 'mallory', avatarUrl: null, type: 'User' },
          installedBy: null,
        },
      },
    ])
  })

  test('is announced once, however often it pushes', async () => {
    await deliver('pull_request', pushed())
    await deliver('pull_request', pushed())
    expect(studio.told).toHaveLength(1)
  })

  test('is reviewed from the first push after a member approved it', async () => {
    await deliver('pull_request', pushed())
    studio.approved.add(installationId)
    expect((await deliver('pull_request', pushed())).skipped).toBeUndefined()
    expect(reviewed).toEqual(['mallory/api'])
  })

  test('cannot call the bot either', async () => {
    const mention = {
      action: 'created',
      installation: { id: installationId },
      repository: { name: 'api', owner: ACCOUNT },
      issue: { number: 3, pull_request: {} },
      comment: {
        id: 1,
        body: `@${whiskersEnvConfig.github.botHandle} review`,
        author_association: 'OWNER',
        user: { login: 'mallory', type: 'User' },
      },
    }
    await deliver('issue_comment', mention)
    expect(mentioned).toEqual([])
    studio.approved.add(installationId)
    await deliver('issue_comment', mention)
    expect(mentioned).toEqual(['mallory/api'])
  })

  test('nor does it have us look up what its account is called now', async () => {
    const news = { action: 'renamed', account: ACCOUNT, installation: { id: installationId } }
    expect((await deliver('installation_target', news)).skipped).toContain('approve')
    expect(renamed).toEqual([])
    studio.approved.add(installationId)
    await deliver('installation_target', news)
    expect(renamed).toEqual(['mallory'])
  })

  test('nor do its merge queues hear anything', async () => {
    const asked = {
      action: 'checks_requested',
      merge_group: { head_sha: 'e'.repeat(40), head_ref: 'refs/heads/any' },
      installation: { id: installationId },
      repository: { id: 31, name: 'api', full_name: 'mallory/api', owner: ACCOUNT },
    }
    expect((await deliver('merge_group', asked)).skipped).toContain('approve')
    expect(queued).toEqual([])
    studio.approved.add(installationId)
    await deliver('merge_group', asked)
    expect(queued).toEqual(['mallory/api'])
  })
})

describe('an approved installation', () => {
  test('is reviewed without asking studio about every event', async () => {
    studio.approved.add(installationId)
    studio.known.add(installationId)
    await deliver('pull_request', pushed())
    await deliver('pull_request', pushed())
    expect(reviewed).toHaveLength(2)
    expect(studio.asked).toBe(1)
    expect(studio.told).toEqual([])
  })
})

describe('while studio does not answer', () => {
  test('an installation it turned away stays out', async () => {
    await deliver('pull_request', pushed())
    studio.isSilent = true
    expect((await deliver('pull_request', pushed())).skipped).toBeDefined()
    expect(reviewed).toEqual([])
  })

  test('one it was never asked about is reviewed: silence switches nothing off', async () => {
    studio.isSilent = true
    await deliver('pull_request', pushed())
    expect(reviewed).toEqual(['mallory/api'])
  })
})

describe('the App on an account', () => {
  const installation = (action: string) => ({
    action,
    installation: { id: installationId, account: { ...ACCOUNT, type: 'Organization' } },
    sender: { login: 'eve' },
  })

  test('installed: studio learns who did it before anything is pushed', async () => {
    await deliver('installation', installation('created'))
    expect(studio.told).toMatchObject([
      { path: 'installations', body: { installationId, installedBy: 'eve' } },
    ])
  })

  test('uninstalled: there is nothing left to decide about', async () => {
    await deliver('installation', installation('deleted'))
    expect(studio.told).toEqual([{ path: 'installations/removed', body: { installationId } }])
  })

  test.each(['created', 'deleted'])(
    'while studio is away, %s is a failed delivery, which is asked for again',
    async (action) => {
      studio.isSilent = true
      await deliver('installation', installation(action), 503)
      studio.isSilent = false
      await deliver('installation', installation(action))
      expect(studio.told).toHaveLength(1)
    },
  )

  test('without a studio there is nobody to tell, and nothing to ask for again', async () => {
    whiskersEnvConfig.app.internalToken = ''
    await deliver('installation', installation('created'))
    expect(studio.told).toEqual([])
  })
})
