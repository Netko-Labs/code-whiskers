import { beforeAll, describe, expect, test } from 'bun:test'
import { emptyTestDatabase } from '@code-whiskers/test-db'
import {
  eventTable,
  SentryEventSchema,
  TEST_EVENT_TAG,
  TEST_EVENT_TITLE,
} from '@code-whiskers/whiskers-domain'
import { db } from '@code-whiskers/whiskers-repository'
import { sendTestEvent } from '../src/mutations/tracker'
import { insertProject } from '../src/mutations/tracker/create-project'
import { getIssue } from '../src/queries/tracker/get-issue'
import { fingerprintOf, levelOf, messageOf, testEventOf } from '../src/tracker'

describe('testEventOf', () => {
  const event = testEventOf(new Date('2026-10-04T12:00:00Z'), 'f'.repeat(32))

  test('parses as an SDK event would', () => {
    expect(SentryEventSchema.safeParse(event).success).toBe(true)
  })

  test('groups into one error issue titled with the sentence, tagged test', () => {
    expect(messageOf(event)).toBe(TEST_EVENT_TITLE)
    expect(levelOf(event)).toBe('error')
    expect(fingerprintOf(event)).toBe(fingerprintOf(testEventOf(new Date())))
    expect(event.environment).toBe(TEST_EVENT_TAG)
  })

  test('names no release, or a project would list one that never shipped', () => {
    expect(event).not.toHaveProperty('release')
  })

  test('every send is a new event, never an SDK retry', () => {
    expect(testEventOf(new Date()).event_id).not.toBe(testEventOf(new Date()).event_id)
  })
})

describe('sendTestEvent', () => {
  // The id is the one project-keys.test.ts knows: Bun keeps that file's module mock.
  beforeAll(async () => {
    await emptyTestDatabase(db)
    await insertProject({ id: '7', name: 'web', publicKey: 'a'.repeat(32) })
  })

  test('goes through ingest: twice is one issue with two events', async () => {
    const first = await sendTestEvent('7')
    const second = await sendTestEvent('7')
    expect(second?.issueId).toBe(first?.issueId as string)
    const detail = await getIssue(first?.issueId as string, '24h')
    expect(detail?.issue).toMatchObject({
      projectId: '7',
      title: TEST_EVENT_TITLE,
      eventCount: 2,
      firstRelease: null,
    })
  })

  test('an unknown project ingests nothing', async () => {
    const before = await db.$count(eventTable)
    expect(await sendTestEvent('8')).toBeUndefined()
    expect(await db.$count(eventTable)).toBe(before)
  })
})
