import { beforeEach, describe, expect, mock, test } from 'bun:test'

const NOTE_ID = '0b9d2b64-5b53-4a3f-9d3c-2a4f2f0e6a11'
const ACTIVITY_ID = '5f0a7c1e-3f0b-4f0f-8a55-6d1f0e9b2c33'
let isAllowed = true
let undoOutcome = 'done'
const REOPENED = { status: 'open', count: 1 }

// Bun keeps a module mock for the rest of the process: spread the real module so later test
// files importing it still find every export.
const realService = await import('@code-whiskers/studio-service')
mock.module('@code-whiskers/studio-service', () => ({
  ...realService,
  auth: {
    api: {
      getSession: async () => ({
        user: { id: 'juan' },
        session: { expiresAt: '2030-01-01T00:00:00.000Z' },
      }),
    },
  },
  deleteMemoryNote: async () =>
    isAllowed ? { activityId: ACTIVITY_ID, findings: REOPENED } : null,
  updateMemoryNote: async () => (isAllowed ? { activityId: ACTIVITY_ID, findings: null } : null),
  undoMemoryActivity: async () => ({
    outcome: undoOutcome,
    findings: undoOutcome === 'done' ? REOPENED : null,
  }),
}))

const { memoryRoutes } = await import('../src/routes/memory')

const send = (method: string, body?: unknown) =>
  memoryRoutes.handle(
    new Request(`http://studio.test/memory/${NOTE_ID}`, {
      method,
      headers: { 'content-type': 'application/json' },
      body: body === undefined ? undefined : JSON.stringify(body),
    }),
  )

describe('changing a memory note', () => {
  beforeEach(() => {
    isAllowed = true
  })

  test('answers with what undoes it, and what became of the finding it came from', async () => {
    const answer = { ok: true, activityId: ACTIVITY_ID }
    expect(await (await send('DELETE')).json()).toEqual({ ...answer, findings: REOPENED })
    const retired = await send('PATCH', { status: 'retired' })
    expect(await retired.json()).toEqual({ ...answer, findings: null })
  })

  test('a note out of reach is refused', async () => {
    isAllowed = false
    for (const response of [await send('DELETE'), await send('PATCH', { status: 'retired' })]) {
      expect(response.status).toBe(403)
      expect(await response.json()).toEqual({ message: 'it is gone, or you have no access to it' })
    }
  })
})

describe('undoing a change', () => {
  const undo = async (outcome: string) => {
    undoOutcome = outcome
    const url = `http://studio.test/memory/activity/${ACTIVITY_ID}/undo`
    const response = await memoryRoutes.handle(new Request(url, { method: 'POST' }))
    return [response.status, await response.json()]
  }

  test('a refusal says why, so nobody is told to try again for nothing', async () => {
    expect(await undo('done')).toEqual([200, { ok: true, findings: REOPENED }])
    const refusals = {
      'already-undone': [409, { message: 'that change was already taken back' }],
      'note-gone': [409, { message: 'the note was deleted since' }],
      'repository-gone': [409, { message: 'its repository is not connected any more' }],
      missing: [404, { message: 'it is gone, or you have no access to it' }],
    }
    for (const [outcome, refusal] of Object.entries(refusals)) {
      expect(await undo(outcome)).toEqual(refusal)
    }
  })
})
