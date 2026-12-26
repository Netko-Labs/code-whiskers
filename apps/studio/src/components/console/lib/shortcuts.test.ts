import { describe, expect, test } from 'bun:test'
import { readSources } from '@/shared/read-sources'
import { RESOLVE_OPTIONS } from '../shared/issue-lifecycle'
import type { KeysAtHand } from './types'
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

  test('says of a key what the menu of an issue says of it', () => {
    const later = RESOLVE_OPTIONS.find(({ mode }) => mode === 'next_release')
    expect(SHORTCUT_GROUPS.flatMap(({ entries }) => entries)).toContainEqual({
      keys: later?.keys ?? [],
      label: later?.label ?? '',
    })
  })

  test('names the key of a message that can be taken back', async () => {
    expect(await keysOnButtons('console-shell')).toEqual(['z'])
    expect(keysOnSheet('General')).toContain('z')
  })

  const keysIn = (atHand: Partial<KeysAtHand>) =>
    shortcutsThatWork(SHORTCUT_GROUPS, {
      isFoldable: true,
      hasSingleKeys: true,
      ...atHand,
    }).flatMap(({ entries }) => entries.map(({ keys }) => keys.join('+')))

  test('leaves the sidebar out where there is none to fold', () => {
    expect(keysIn({})).toContain('[')
    expect(keysIn({ isFoldable: false })).not.toContain('[')
    expect(keysIn({ isFoldable: false })).toContain('mod+k')
  })

  test('has only what still works while single keys are off, and no group without a key', () => {
    expect(new Set(keysIn({ hasSingleKeys: false }))).toEqual(
      new Set(['mod+k', 'escape', 'down', 'up', 'enter']),
    )
    const groups = shortcutsThatWork(SHORTCUT_GROUPS, { isFoldable: true, hasSingleKeys: false })
    expect(groups.map(({ title }) => title)).toEqual(['General', 'Lists', 'Inbox', 'Issues'])
  })
})
