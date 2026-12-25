import { describe, expect, test } from 'bun:test'
import { ResponseError } from '@/integrations/observability'
import type { Installation, InstanceHealth, InstanceReviewer } from '@/integrations/studio-api'
import { isWorkerSilence, problemsOf } from './utils'

const NOW = new Date('2026-12-23T12:00:00Z')

const health = (status: InstanceHealth['status']): InstanceHealth => ({
  status,
  latencyMs: 9,
  checkedAt: NOW,
  release: null,
})
const reviewer = (...problems: string[]): InstanceReviewer => ({
  provider: 'openrouter',
  model: 'm',
  isAgentic: false,
  credentials: [],
  executable: null,
  problems,
})
const waiting = (login: string, installedBy: string | null = null): Installation => ({
  installationId: 1,
  login,
  name: null,
  avatarUrl: null,
  accountType: 'Organization',
  status: 'waiting',
  isMine: false,
  installedBy,
  requestedAt: new Date('2026-12-21T12:00:00Z'),
  syncedAt: null,
  uninstalledAt: null,
  members: 0,
  repositories: 0,
  watched: 0,
})
const fine = {
  health: health('ok'),
  reviewer: reviewer(),
  isReviewerSilent: false,
  waiting: [],
}

describe('problemsOf', () => {
  test('nothing is said while nothing is wrong, nor before anyone answered', () => {
    expect(problemsOf(fine, NOW)).toEqual([])
    expect(problemsOf({ ...fine, health: undefined, reviewer: undefined }, NOW)).toEqual([])
  })

  test('away, without its database and refusing studio are three different things to mend', () => {
    const detailOf = (status: InstanceHealth['status'], isReviewerSilent = false) =>
      problemsOf({ ...fine, health: health(status), isReviewerSilent }, NOW).map((p) => p.detail)
    expect(detailOf('unreachable', true)).toEqual([expect.stringContaining('WHISKERS_URL')])
    expect(detailOf('degraded')).toEqual([expect.stringContaining('DATABASE_URL')])
    expect(detailOf('refused', true)).toEqual([expect.stringContaining('INTERNAL_TOKEN')])
    expect(detailOf('ok', true)).toEqual([expect.stringContaining('Its logs say why')])
  })

  test('a request that never got through says nothing about the worker', () => {
    expect(isWorkerSilence(new ResponseError('Whiskers did not answer', 502))).toBe(true)
    expect(isWorkerSilence(new TypeError('Failed to fetch'))).toBe(false)
    expect(isWorkerSilence(new ResponseError('Request failed (500)', 500))).toBe(false)
    expect(isWorkerSilence(null)).toBe(false)
  })

  test('what the worker last said about the reviewer is dropped while it is away', () => {
    const stale = reviewer('add OPENAI_API_KEY in the AI reviewer settings')
    const problems = problemsOf(
      { ...fine, health: health('unreachable'), reviewer: stale, isReviewerSilent: true },
      NOW,
    )
    expect(problems.map((problem) => problem.id)).toEqual(['worker'])
  })

  test('what keeps GitHub away comes before the reviewer, which has nothing to read without it', () => {
    const asked = {
      ...reviewer('add OPENAI_API_KEY in the AI reviewer settings'),
      github: {
        app: 'set GITHUB_APP_ID and GITHUB_APP_PRIVATE_KEY_B64 on the worker',
        webhooks: 'set GITHUB_WEBHOOK_SECRET on the worker',
      },
    }
    const [app, webhooks, key] = problemsOf({ ...fine, reviewer: asked }, NOW)
    expect(app).toMatchObject({
      area: 'github',
      title: 'Whiskers cannot act on GitHub',
      detail:
        'Nothing there is read or reviewed until it can. Set `GITHUB_APP_ID` and `GITHUB_APP_PRIVATE_KEY_B64` on the worker.',
    })
    expect(webhooks).toMatchObject({
      area: 'github',
      detail: expect.stringContaining('Set `GITHUB_WEBHOOK_SECRET` on the worker.'),
    })
    expect(key).toMatchObject({ area: 'reviewer', title: 'No key for OpenAI' })

    const settled = { ...asked, problems: [], github: { app: null, webhooks: null } }
    expect(problemsOf({ ...fine, reviewer: settled }, NOW)).toEqual([])
  })

  test('a missing key names the provider, what stops, and leads to its field', () => {
    const [reviews, mentions] = problemsOf(
      {
        ...fine,
        reviewer: reviewer(
          'add ANTHROPIC_API_KEY in the AI reviewer settings',
          'add OPENROUTER_API_KEY in the AI reviewer settings — mentions and fixes fail without it',
        ),
      },
      NOW,
    )
    expect(reviews).toMatchObject({
      tone: 'error',
      title: 'No key for Anthropic',
      detail:
        'Reviews fail without it. Add it below, or set `ANTHROPIC_API_KEY` in the worker’s env.',
      action: { kind: 'key', name: 'ANTHROPIC_API_KEY' },
    })
    expect(mentions).toMatchObject({ tone: 'warning', title: 'No key for OpenRouter' })
    expect(mentions?.detail).toStartWith('Mentions and fixes fail without it.')
  })

  test('any other complaint of the worker is passed on, its variables set as evidence', () => {
    expect(
      problemsOf({
        ...fine,
        reviewer: reviewer('CLAUDE_CODE_EXECUTABLE points at a missing file'),
      }),
    ).toMatchObject([
      {
        title: 'The reviewer cannot start',
        detail: '`CLAUDE_CODE_EXECUTABLE` points at a missing file.',
        action: null,
      },
    ])
  })

  test('an installation that waits says who asked and since when', () => {
    expect(problemsOf({ ...fine, waiting: [waiting('acme', 'mina')] }, NOW)).toMatchObject([
      {
        title: 'acme waits for approval',
        detail:
          '@mina installed the App there 2d ago. Nothing there is read or reviewed until a member approves.',
        action: { kind: 'installations' },
      },
    ])
    const many = ['a', 'b', 'c', 'd'].map((login) => waiting(login))
    expect(problemsOf({ ...fine, waiting: many }, NOW)[0]).toMatchObject({
      title: '4 GitHub accounts wait for approval',
      detail: expect.stringContaining('a, b, and 2 more.'),
    })
  })
})
