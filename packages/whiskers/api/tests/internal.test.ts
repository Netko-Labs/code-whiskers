import { describe, expect, test } from 'bun:test'
import { whiskersEnvConfig } from '@code-whiskers/whiskers-config'
import { fakeService } from './support/service'

whiskersEnvConfig.app.internalToken = 'internal-test-token'

const mirrored: unknown[] = []
const deleted: unknown[] = []
const previewed: unknown[] = []

await fakeService({
  setIssueLifecycle: async (body: unknown) => {
    mirrored.push(body)
    return []
  },
  deleteIssue: async (body: unknown) => {
    deleted.push(body)
    return true
  },
  previewCondition: async (body: unknown) => {
    previewed.push(body)
    return { count: 3, days: [0, 0, 0, 0, 1, 0, 2], isCapped: false }
  },
  getRuleProjects: async () => [{ projectId: '4', name: 'checkout', repository: 'acme/checkout' }],
})

const { internalRoutes } = await import('../src/routes/internal')

const ISSUE_ID = '6762076c-880a-40ba-ac33-2830f16207d5'

const postAbout = (what: 'lifecycle' | 'delete') => (body: unknown, token?: string) =>
  internalRoutes.handle(
    new Request(`http://whiskers.test/internal/issues/${what}`, {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        ...(token && { authorization: `Bearer ${token}` }),
      },
      body: JSON.stringify(body),
    }),
  )
const postLifecycle = postAbout('lifecycle')
const postDelete = postAbout('delete')

describe('POST /internal/issues/lifecycle', () => {
  const body = {
    projectId: 'p1',
    issueIds: [ISSUE_ID],
    status: 'resolved',
    resolve: { mode: 'next_release' },
  }

  test('studio with the token mirrors a decision', async () => {
    const response = await postLifecycle(body, 'internal-test-token')
    expect(response.status).toBe(200)
    expect(await response.json()).toEqual({ issues: [] })
    expect(mirrored.at(-1)).toEqual(body)
  })

  test('no token, or the wrong one, changes nothing', async () => {
    const before = mirrored.length
    expect((await postLifecycle(body)).status).toBe(401)
    expect((await postLifecycle(body, 'internal-test-tokeX')).status).toBe(401)
    // As many characters as the real one, twice the bytes.
    expect((await postLifecycle(body, 'é'.repeat('internal-test-token'.length))).status).toBe(401)
    expect(mirrored).toHaveLength(before)
  })

  test('a decision not bound to a project is refused', async () => {
    const { projectId: _, ...unbound } = body
    const before = mirrored.length
    expect((await postLifecycle(unbound, 'internal-test-token')).status).toBe(422)
    expect(mirrored).toHaveLength(before)
  })

  test('a selection past 100 issues is refused', async () => {
    const tooMany = { ...body, issueIds: Array.from({ length: 101 }, () => ISSUE_ID) }
    expect((await postLifecycle(tooMany, 'internal-test-token')).status).toBe(422)
  })
})

describe('POST /internal/issues/delete', () => {
  const body = { projectId: 'p1', issueId: ISSUE_ID }

  test('studio with the token deletes an issue of a project; nobody else does', async () => {
    expect((await postDelete(body)).status).toBe(401)
    expect((await postDelete(body, 'internal-test-tokeX')).status).toBe(401)
    expect(deleted).toEqual([])
    const response = await postDelete(body, 'internal-test-token')
    expect(await response.json()).toEqual({ deleted: true })
    expect(deleted).toEqual([body])
  })

  test('one that is not bound to a project, or names no issue, is refused', async () => {
    const before = deleted.length
    for (const half of [{ issueId: ISSUE_ID }, { projectId: 'p1' }]) {
      expect((await postDelete(half, 'internal-test-token')).status).toBe(422)
    }
    expect(deleted).toHaveLength(before)
  })
})

describe('POST /internal/alerts/preview', () => {
  const draft = {
    triggers: ['new_issue', 'issue_regressed'],
    projectIds: [],
    environment: 'production',
    minLevel: null,
    release: null,
    threshold: 1,
    windowMinutes: 5,
    actionIntervalMinutes: 30,
    owner: 'netko-labs',
  }
  const postPreview = (body: unknown, token?: string) =>
    internalRoutes.handle(
      new Request('http://whiskers.test/internal/alerts/preview', {
        method: 'POST',
        headers: {
          'content-type': 'application/json',
          ...(token && { authorization: `Bearer ${token}` }),
        },
        body: JSON.stringify(body),
      }),
    )

  test('studio with the token gets a week of counts', async () => {
    const response = await postPreview(draft, 'internal-test-token')
    expect(response.status).toBe(200)
    expect(await response.json()).toMatchObject({ count: 3 })
    expect(previewed.at(-1)).toEqual(draft)
  })

  test('without the token nothing is counted', async () => {
    const before = previewed.length
    expect((await postPreview(draft)).status).toBe(401)
    expect(previewed).toHaveLength(before)
  })

  test('a draft without an owner is refused', async () => {
    const { owner: _, ...unscoped } = draft
    expect((await postPreview(unscoped, 'internal-test-token')).status).toBe(422)
  })
})

describe('GET /internal/alerts/projects', () => {
  const getProjects = (token?: string) =>
    internalRoutes.handle(
      new Request('http://whiskers.test/internal/alerts/projects', {
        headers: { ...(token && { authorization: `Bearer ${token}` }) },
      }),
    )

  test('studio with the token learns who owns which project; nobody else does', async () => {
    const response = await getProjects('internal-test-token')
    expect(await response.json()).toEqual([
      { projectId: '4', name: 'checkout', repository: 'acme/checkout' },
    ])
    expect((await getProjects()).status).toBe(401)
  })
})
