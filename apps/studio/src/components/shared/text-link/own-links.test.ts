import { expect, test } from 'bun:test'
import { Glob } from 'bun'

const COMPONENTS = `${import.meta.dir}/../..`

/** A button or a link around more than its words: only the words are underlined. */
const PART_OF_A_CONTROL = [
  'console/issue-detail/issue-header/issue-cause.tsx',
  'console/overview/overview-timeline/timeline-lane-label.tsx',
  'console/telemetry/logs-explorer/logs-volume/level-key.tsx',
  'console/telemetry/shared/attribute-list/attribute-list.tsx',
]

/** Not on the shared links yet. Take a folder out of this list when its last one is. */
const STILL_OWN = [
  'console/code-review/',
  'console/console-shell/',
  'console/shared/project-setup/',
  'console/triage/',
]

const isKnown = (path: string): boolean =>
  path.startsWith('shared/text-link/') ||
  PART_OF_A_CONTROL.includes(path) ||
  STILL_OWN.some((folder) => path.startsWith(folder))

test('a link in the text looks the same on every page', async () => {
  const found: string[] = []
  for await (const path of new Glob('**/*.{ts,tsx}').scan(COMPONENTS)) {
    if (/\bunderline-offset-/.test(await Bun.file(`${COMPONENTS}/${path}`).text())) found.push(path)
  }
  expect(found.filter((path) => !isKnown(path))).toEqual([])
})

test('a link that cuts itself short still answers a finger above and below it', async () => {
  const cut: string[] = []
  for await (const path of new Glob('**/*.tsx').scan(COMPONENTS)) {
    const text = await Bun.file(`${COMPONENTS}/${path}`).text()
    for (const [classes] of text.matchAll(/cn\([^()]*QUIET_LINK[^()]*\)/g)) {
      if (classes.includes('truncate') && !classes.includes('tap-room')) cut.push(path)
    }
  }
  expect(cut).toEqual([])
})

test('the arrow up and out is only on what leaves CodeWhiskers', async () => {
  const found: string[] = []
  for await (const path of new Glob('**/*.tsx').scan(COMPONENTS)) {
    const text = await Bun.file(`${COMPONENTS}/${path}`).text()
    if (text.includes('IconArrowUpRight') && !text.includes('target="_blank"')) found.push(path)
  }
  expect(found).toEqual([])
})
