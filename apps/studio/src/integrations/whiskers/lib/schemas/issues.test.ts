import { describe, expect, test } from 'bun:test'
import { whiskersIssueSchema } from './issues'

describe('the marks of an issue', () => {
  const badgesOf = (patch: object) =>
    whiskersIssueSchema.parse({
      id: 'i1',
      projectId: '1',
      fingerprint: 'f',
      title: 'boom',
      level: 'error',
      status: 'unresolved',
      eventCount: 1,
      firstSeen: '2026-12-01T00:00:00.000Z',
      lastSeen: '2026-12-01T00:00:00.000Z',
      ...patch,
    }).badges

  test('one from a worker that never heard of a mark has none', () => {
    expect(badgesOf({})).toEqual([])
    expect(badgesOf({ badges: ['spiking', 'new'] })).toEqual(['new', 'spiking'])
  })

  test('back from the archive joins the badges, though the worker says it apart', () => {
    expect(badgesOf({ badges: ['spiking', 'new'], isReturned: true })).toEqual([
      'new',
      'returned',
      'spiking',
    ])
  })

  test('a badge of tomorrow is left out, and the issue is still read', () => {
    expect(badgesOf({ badges: ['new', 'escalating'] })).toEqual(['new'])
  })
})
