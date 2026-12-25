import { describe, expect, test } from 'bun:test'
import type { WhiskersIssueDetail } from '@/integrations/whiskers'
import { detailWith, issueWith } from './test-fixtures'
import { axisTicksOf, bucketName, describeBucket, issueTimelineOf, markLabelOf } from './timeline'

describe('issueTimelineOf', () => {
  const at = (day: number, hour = 12) => new Date(Date.UTC(2026, 11, day, hour))
  const { buckets, events, peak } = issueTimelineOf(
    detailWith({
      issue: issueWith({ firstSeen: at(18), resolvedAt: at(20), regressedAt: at(22) }),
      releases: [
        { name: 'shop@3', count: 2, firstSeen: at(22, 14) },
        { name: 'shop@2', count: 2, firstSeen: at(22, 13) },
        { name: 'shop@1', count: 9, firstSeen: at(18) },
        { name: 'shop@0', count: 1, firstSeen: at(1) },
      ],
    }),
    '14d',
  )
  const dayOf = (day: number) => buckets.find((bucket) => bucket.at.getUTCDate() === day)

  test('only the days it began and came back are trouble', () => {
    expect(buckets.filter(({ isTrouble }) => isTrouble).map(({ at }) => at.getUTCDate())).toEqual([
      18, 22,
    ])
    expect([events, peak]).toEqual([91, 13])
  })

  test('they have the color of the level, as the ring has', () => {
    const warning = issueWith({ level: 'warning', firstSeen: at(18), regressedAt: at(22) })
    const timeline = issueTimelineOf(detailWith({ issue: warning }), '14d')
    expect(timeline.tone).toBe('warning')
    expect(timeline.buckets.flatMap(({ moments }) => moments.map(({ ring }) => ring.tone))).toEqual(
      ['warning'],
    )
  })

  test('the key says what the colored bars are, and nothing when none is', () => {
    const troubleOf = (issue: Partial<WhiskersIssueDetail['issue']>) =>
      issueTimelineOf(detailWith({ issue: issueWith(issue) }), '14d').trouble
    expect(troubleOf({ firstSeen: at(18) })).toBe('Where it began')
    expect(troubleOf({ firstSeen: at(1), regressedAt: at(22) })).toBe('Where it came back')
    expect(troubleOf({ firstSeen: at(18), regressedAt: at(22) })).toBe(
      'Where it began and came back',
    )
    expect(troubleOf({ firstSeen: at(1) })).toBeNull()
  })

  test('the day the archive ran out is one it came back on, and says which way', () => {
    const back = issueWith({ firstSeen: at(1), regressedAt: at(15), unarchivedAt: at(20) })
    const timeline = issueTimelineOf(detailWith({ issue: back }), '14d')
    expect(timeline.trouble).toBe('Where it came back')
    expect(
      timeline.buckets.flatMap(({ at, isTrouble, moments }) =>
        moments.map(({ what }) => [at.getUTCDate(), isTrouble, what]),
      ),
    ).toEqual([
      [15, true, 'came back'],
      [20, true, 'came back from the archive'],
    ])
  })

  test('a quiet fortnight has no peak', () => {
    const histogram = detailWith().histogram.map(({ bucket }) => ({ bucket, count: 0 }))
    expect(issueTimelineOf(detailWith({ histogram }), '14d').peak).toBe(0)
  })

  test('a release stands where the issue was first seen in it, oldest first', () => {
    expect(dayOf(18)?.releases).toEqual(['shop@1'])
    expect(dayOf(22)?.releases).toEqual(['shop@2', 'shop@3'])
    expect(buckets.flatMap(({ releases }) => releases)).not.toContain('shop@0')
  })

  test('decisions stand on the day they were made', () => {
    expect(dayOf(20)?.moments.map(({ what }) => what)).toEqual(['was resolved'])
    expect(dayOf(22)?.moments.map(({ what }) => what)).toEqual(['came back'])
  })

  test('a name goes where it fits: right of its mark, left at the end, nowhere in a crowd', () => {
    const marks = (...indexes: number[]) =>
      buckets.map((bucket, i) => ({
        ...bucket,
        moments: [],
        releases: indexes.includes(i) ? ['shop@1'] : [],
      }))
    expect(markLabelOf(marks(2), 2)).toEqual({ side: 'right', columns: 11 })
    expect(markLabelOf(marks(12), 12)).toEqual({ side: 'left', columns: 12 })
    expect(markLabelOf(marks(4, 12), 4)).toEqual({ side: 'right', columns: 7 })
    expect(markLabelOf(marks(4, 12), 12)).toBeNull()
    expect(markLabelOf(marks(4, 6), 4)).toEqual({ side: 'left', columns: 4 })
  })

  test('the axis names a few columns and leaves its end to now', () => {
    expect(axisTicksOf(buckets, '14d').map(({ index }) => index)).toEqual([0, 3, 6, 9])
  })
})

describe('reading a column out', () => {
  const quiet = { events: 0, isTrouble: false, releases: [], moments: [] }

  test('a day that starts an hour off midnight, before a clock change, keeps its name', () => {
    const lateStart = { ...quiet, at: new Date(2026, 9, 24, 23) }
    expect(bucketName(lateStart, '14d')).toBe('Sun, Oct 25')
    const early = Array.from({ length: 14 }, () => lateStart)
    expect(axisTicksOf(early, '14d')[0]?.label).toBe('Oct 25')
  })

  test('everything in the column is in one sentence', () => {
    const { buckets } = issueTimelineOf(
      detailWith({
        issue: issueWith({ regressedAt: new Date(2026, 11, 22, 12) }),
        releases: [{ name: 'shop@2', count: 2, firstSeen: new Date(2026, 11, 22, 13) }],
        histogram: [{ bucket: new Date(2026, 11, 22), count: 3 }],
      }),
      '14d',
    )
    expect(buckets.map((bucket) => describeBucket(bucket, '14d'))).toEqual([
      'Tue, Dec 22: 3 events, first seen in shop@2, came back',
    ])
  })
})
