import { expect, test } from 'bun:test'
import { pathsWhere } from '@/shared/read-sources'

/** A button or a link around more than its words: only the words are underlined. */
const PART_OF_A_CONTROL = [
  'console/issue-detail/issue-header/issue-cause.tsx',
  'console/overview/overview-timeline/timeline-lane-label.tsx',
  'console/telemetry/logs-explorer/logs-volume/level-key.tsx',
  'console/telemetry/shared/attribute-list/attribute-list.tsx',
]

/** What a finger has above and below a line that cuts itself, in px: a class can take a side away. */
function roomOf(classes: string): number {
  return ['t', 'b'].reduce((sum, side) => {
    const own = classes.match(new RegExp(`pointer-coarse:p[${side}y]-(\\d+)`))?.[1]
    return sum + (own ? Number(own) * 4 : classes.includes('tap-room') ? 12 : 0)
  }, 0)
}

test('a link in the text looks the same on every page', async () => {
  const found = await pathsWhere('components', (text) => /\bunderline-offset-/.test(text))
  expect(found.filter((path) => !path.startsWith('shared/text-link/'))).toEqual(PART_OF_A_CONTROL)
})

test('a link that cuts itself short still answers a finger above and below it', async () => {
  const cut = await pathsWhere('components', (text) =>
    [...text.matchAll(/cn\([^()]*QUIET_LINK[^()]*\)|`[^`]*QUIET_LINK[^`]*`/g)].some(
      // The smallest line is 16px, and a finger gets 40.
      ([classes]) => /truncate|line-clamp/.test(classes) && roomOf(classes) < 24,
    ),
  )
  expect(cut).toEqual([])
})

test('a line that truncates around a link leaves room for its ring', async () => {
  const cut = await pathsWhere('components', (text) =>
    [...text.matchAll(/<span[^>]*tap-room[^'"]*/g)].some(([line]) => !line.includes('ring-room')),
  )
  expect(cut).toEqual([])
})

test('a text cut after some lines has no room below, where the next line would show', async () => {
  const shown = await pathsWhere('components', (text) =>
    [...text.matchAll(/(['"])(?:(?!\1).)*line-clamp(?:(?!\1).)*\1/g)].some(([classes]) =>
      /tap-room|\bp[by]?-\d/.test(classes),
    ),
  )
  expect(shown).toEqual([])
})

test('the arrow up and out is only on what leaves CodeWhiskers', async () => {
  const found = await pathsWhere(
    'components',
    (text) => text.includes('IconArrowUpRight') && !text.includes('target="_blank"'),
  )
  expect(found).toEqual([])
})
