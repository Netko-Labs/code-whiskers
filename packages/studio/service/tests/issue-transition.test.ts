import { beforeEach, describe, expect, test } from 'bun:test'
import {
  type IssueTransitionBody,
  triageActivity,
  triageState,
  user,
} from '@code-whiskers/studio-domain'
import { db } from '@code-whiskers/studio-repository'
import { emptyTestDatabase } from '@code-whiskers/test-db'
import { recordIssueTransition } from '../src/mutations'

const ISSUE = '6762076c-880a-40ba-ac33-2830f16207d5'
const EVENT = '0b6c0f0e-6d0a-4a56-9a0e-3a3f6f1f9a11'
const MINUTE = 60_000

const regression = (patch: Partial<IssueTransitionBody> = {}): IssueTransitionBody => ({
  issueId: ISSUE,
  projectId: '1',
  kind: 'regressed',
  eventId: EVENT,
  release: 'web@2',
  ...patch,
})

const resolvedBy = (userId: string, updatedAt: Date) =>
  db.insert(triageState).values({
    scope: 'project:1',
    itemKind: 'issue',
    itemRef: ISSUE,
    status: 'resolved',
    resolveMode: 'now',
    updatedBy: userId,
    updatedAt,
  })

const record = (body: IssueTransitionBody) =>
  db.transaction((tx) => recordIssueTransition(tx, body))

const state = async () => (await db.select().from(triageState))[0]
const timeline = () => db.select().from(triageActivity)

beforeEach(async () => {
  await emptyTestDatabase(db)
  await db.insert(user).values({ id: 'mina', name: 'Mina', email: 'mina@netko.test' })
})

describe('recordIssueTransition', () => {
  test('reopens the issue and says so on its timeline, once however often it is told', async () => {
    await resolvedBy('mina', new Date(Date.now() - MINUTE))
    expect(await record(regression())).toBe(true)
    expect(await record(regression())).toBe(false)
    expect(await state()).toMatchObject({ status: 'open', resolveMode: null, updatedBy: null })
    expect(await timeline()).toMatchObject([
      { kind: 'regressed', actorUserId: null, data: { eventId: EVENT, release: 'web@2' } },
    ])
  })

  test('a repeat leaves the decision somebody made after the first post alone', async () => {
    await record(regression())
    await db.update(triageState).set({ status: 'resolved', updatedBy: 'mina' })
    expect(await record(regression())).toBe(false)
    expect(await state()).toMatchObject({ status: 'resolved', updatedBy: 'mina' })
  })

  test('one that arrives late lands at its own time and under a newer decision', async () => {
    const at = new Date(Date.now() - 2 * MINUTE)
    await resolvedBy('mina', new Date(Date.now() - MINUTE))
    expect(await record(regression({ at }))).toBe(true)
    expect(await state()).toMatchObject({ status: 'resolved', updatedBy: 'mina' })
    expect((await timeline())[0]?.createdAt).toEqual(at)
  })

  test('somebody taking the issue before the post lands decided nothing about its state', async () => {
    const at = new Date(Date.now() - 2 * MINUTE)
    await resolvedBy('mina', new Date(at.getTime() - MINUTE))
    await db.update(triageState).set({ mirroredAt: new Date(at.getTime() - MINUTE) })
    await db.update(triageState).set({ assigneeUserId: 'mina', updatedAt: new Date() })
    await record(regression({ at }))
    expect(await state()).toMatchObject({ status: 'open', assigneeUserId: 'mina' })
  })

  test('a resolve that regressed while studio was still writing it down reopens', async () => {
    const decidedAt = new Date()
    await resolvedBy('mina', decidedAt)
    await record(regression({ at: new Date(decidedAt.getTime() - 40) }))
    expect(await state()).toMatchObject({ status: 'open' })
  })

  test('two events that reopen an issue are two entries', async () => {
    await record(regression())
    await record(regression({ eventId: crypto.randomUUID() }))
    expect(await timeline()).toHaveLength(2)
  })

  test('a snooze that was over is one entry as well, however often it is told', async () => {
    const at = new Date(Date.now() - MINUTE)
    const over = regression({ kind: 'unarchived', eventId: null, release: null, at })
    expect(await record(over)).toBe(true)
    expect(await record(over)).toBe(false)
    expect(await record({ ...over, at: new Date(at.getTime() + MINUTE) })).toBe(true)
    expect(await timeline()).toMatchObject([
      { kind: 'unarchived', createdAt: at, data: { eventId: null, release: null } },
      { kind: 'unarchived' },
    ])
  })
})
