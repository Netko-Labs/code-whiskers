import { describe, expect, test } from 'bun:test'
import { readSources } from '@/shared/read-sources'
import { shortcutsThatWork } from './utils'
import { SHORTCUT_GROUPS } from './values'

/** The keys its buttons say they answer to. */
async function keysOnButtons(folder: string): Promise<string[]> {
  const keys = (await readSources(`components/console/${folder}`)).flatMap(({ text }) =>
    [...text.matchAll(/aria-keyshortcuts="([^"]+)"/g)].map(([, key = '']) => key.toLowerCase()),
  )
  return [...new Set(keys)].sort()
}

const keysOnSheet = (title: string): string[] =>
  (SHORTCUT_GROUPS.find((group) => group.title === title)?.entries ?? [])
    .flatMap(({ keys }) => (keys.length === 1 ? keys : []))
    .sort()

describe('the shortcuts sheet', () => {
  test('names the keys that the inbox has on its buttons, and no other', async () => {
    expect(keysOnSheet('Inbox')).toEqual(await keysOnButtons('triage'))
  })

  test('names the keys that an issue has on its buttons, and no other', async () => {
    const onButtons = await keysOnButtons('issue-detail')
    // In the inbox's pane, where it opens the issue's page.
    expect(keysOnSheet('An issue, or the picked ones')).toEqual(
      onButtons.filter((key) => key !== 'enter'),
    )
  })

  test('names the key of a message that can be taken back', async () => {
    expect(await keysOnButtons('console-shell')).toEqual(['z'])
    expect(keysOnSheet('General')).toContain('z')
  })

  test('leaves the sidebar out where there is none to fold', () => {
    const keysIn = (isFoldable: boolean) =>
      shortcutsThatWork(SHORTCUT_GROUPS, isFoldable).flatMap(({ entries }) =>
        entries.map(({ keys }) => keys.join('+')),
      )
    expect(keysIn(true)).toContain('[')
    expect(keysIn(false)).not.toContain('[')
    expect(keysIn(false)).toContain('mod+k')
  })
})
