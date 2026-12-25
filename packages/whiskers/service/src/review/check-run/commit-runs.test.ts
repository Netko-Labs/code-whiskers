import { expect, test } from 'bun:test'
import { lastEndOf, shownOf } from './commit-runs'
import type { CheckRun } from './types'

const EARLY = '2026-12-25T03:00:00Z'
const LATE = '2026-12-25T04:00:00Z'

const run = (id: number, completedAt: string | null): CheckRun => ({
  id,
  head_sha: 'a'.repeat(40),
  external_id: String(id),
  status: completedAt ? 'completed' : 'queued',
  conclusion: completedAt ? 'success' : null,
  completed_at: completedAt,
  details_url: null,
  output: { title: null, summary: null, text: null, annotations_count: 0, annotations_url: '' },
})
const shown = (...runs: CheckRun[]) => shownOf(runs).map(({ id }) => id)

test('a check that was made last, and one that ended last, may both be shown', () => {
  expect(shown(run(1, EARLY), run(2, LATE), run(3, EARLY))).toEqual([3, 2])
})

test('one that is still open ends after all others, and of several the newest', () => {
  expect(shown(run(1, null), run(2, LATE), run(3, null), run(4, EARLY))).toEqual([4, 3])
})

test('the last end is the one of a check that has ended', () => {
  expect(lastEndOf([run(1, EARLY), run(2, null), run(3, EARLY)])).toBe(Date.parse(EARLY))
  expect(lastEndOf([run(1, null)])).toBe(0)
})
