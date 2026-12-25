import { describe, expect, test } from 'bun:test'
import { groupByDay } from './utils'

/** Local times: a day here is the reader's day. */
const NOW = new Date(2026, 11, 23, 1, 0)
const at = (day: number, hour = 12, minute = 0) => new Date(2026, 11, day, hour, minute)
const banded = (times: (Date | null)[]) =>
  groupByDay(times, (time) => time, NOW).map(({ label, rows }) => [label, rows])

describe('a list under its days', () => {
  test('splits by the reader’s midnights, not by blocks of 24 hours', () => {
    const lastNight = at(22, 23, 59)
    expect(
      banded([at(23, 0, 1), lastNight, at(22, 0), at(21, 23, 59), at(17, 0), at(16, 23, 59)]),
    ).toEqual([
      ['Today', [at(23, 0, 1)]],
      ['Yesterday', [lastNight, at(22, 0)]],
      ['This week', [at(21, 23, 59), at(17, 0)]],
      ['Earlier', [at(16, 23, 59)]],
    ])
  })

  test('leaves out bands that hold nothing, and keeps the order of the list inside one', () => {
    expect(banded([at(2), at(23, 0, 5), null, at(23, 0, 40)])).toEqual([
      ['Today', [at(23, 0, 5), at(23, 0, 40)]],
      ['Earlier', [at(2), null]],
    ])
  })
})
