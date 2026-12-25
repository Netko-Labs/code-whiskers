import { expect, test } from 'bun:test'
import { triageRecordListSchema } from './triage'

test('a decision in words of another version is read as done, and hides no other', () => {
  const decision = {
    scope: 'acme/shop',
    itemKind: 'review',
    itemRef: '#7',
    assigneeUserId: null,
    snoozedUntil: null,
    note: null,
    updatedAt: '2026-09-30T10:00:00Z',
  }
  const read = triageRecordListSchema.parse(
    ['approved', 'tracked', 'open'].map((status) => ({ ...decision, status })),
  )
  expect(read.map(({ status }) => status)).toEqual(['archived', 'archived', 'open'])
})
