import { expect, test } from 'bun:test'
import { pathsWhere } from '@/shared/read-sources'

/** A button or a link around more than its words: only the words are underlined. */
const PART_OF_A_CONTROL = [
  'console/issue-detail/issue-header/issue-cause.tsx',
  'console/overview/overview-timeline/timeline-lane-label.tsx',
  'console/telemetry/logs-explorer/logs-volume/level-key.tsx',
  'console/telemetry/shared/attribute-list/attribute-list.tsx',
]

test('a link in the text looks the same on every page', async () => {
  const found = await pathsWhere('components', (text) => /\bunderline-offset-/.test(text))
  expect(found.filter((path) => !path.startsWith('shared/text-link/'))).toEqual(PART_OF_A_CONTROL)
})

test('a link that cuts itself short still answers a finger above and below it', async () => {
  const cut = await pathsWhere('components', (text) =>
    [...text.matchAll(/cn\([^()]*QUIET_LINK[^()]*\)|`[^`]*QUIET_LINK[^`]*`/g)].some(
      ([classes]) => /truncate|line-clamp/.test(classes) && !classes.includes('tap-room'),
    ),
  )
  expect(cut).toEqual([])
})

test('the arrow up and out is only on what leaves CodeWhiskers', async () => {
  const found = await pathsWhere(
    'components',
    (text) => text.includes('IconArrowUpRight') && !text.includes('target="_blank"'),
  )
  expect(found).toEqual([])
})
