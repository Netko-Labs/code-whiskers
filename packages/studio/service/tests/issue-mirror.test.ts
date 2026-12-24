import { afterAll, beforeEach, describe, expect, test } from 'bun:test'
import { studioEnvConfig } from '@code-whiskers/studio-config'
import { triageState } from '@code-whiskers/studio-domain'
import { db } from '@code-whiskers/studio-repository'
import { emptyTestDatabase } from '@code-whiskers/test-db'
import { reconcileIssueMirror } from '../src/mutations'
import { realtimeBus } from '../src/realtime'

const ISSUE = '6762076c-880a-40ba-ac33-2830f16207d5'
const asked: unknown[] = []
const told: string[][] = []
let isAway = false

const worker = Bun.serve({
  port: 0,
  fetch: async (request) => {
    if (isAway) return new Response('away', { status: 503 })
    asked.push(await request.json())
    return Response.json({ issues: [] })
  },
})
const unsubscribe = realtimeBus.subscribe((topics) => told.push(topics))
const before = { ...studioEnvConfig.whiskers }
Object.assign(studioEnvConfig.whiskers, { url: worker.url.href, internalToken: 'mirror-test' })

afterAll(() => {
  Object.assign(studioEnvConfig.whiskers, before)
  unsubscribe()
  return worker.stop(true)
})

beforeEach(async () => {
  asked.length = 0
  told.length = 0
  isAway = false
  await emptyTestDatabase(db)
  await db.insert(triageState).values({
    scope: 'project:1',
    itemKind: 'issue',
    itemRef: ISSUE,
    status: 'resolved',
    resolveMode: 'now',
  })
})

const mirroredAt = async () => (await db.select().from(triageState))[0]?.mirroredAt

describe('a decision made while whiskers was away', () => {
  test('is sent once whiskers answers, and every open console hears of it', async () => {
    expect(await reconcileIssueMirror()).toBe(1)
    expect(await reconcileIssueMirror()).toBe(0)
    expect(asked).toEqual([
      { projectId: '1', issueIds: [ISSUE], status: 'resolved', resolve: { mode: 'now' } },
    ])
    expect(await mirroredAt()).toBeInstanceOf(Date)
    expect(told).toEqual([['issues']])
  })

  test('keeps waiting while whiskers does not take it', async () => {
    isAway = true
    expect(await reconcileIssueMirror()).toBe(0)
    expect(await mirroredAt()).toBeNull()
    expect(told).toEqual([])
  })
})
