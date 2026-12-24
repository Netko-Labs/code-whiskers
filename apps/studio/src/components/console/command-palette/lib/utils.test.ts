import { describe, expect, test } from 'bun:test'
import { IconBug } from '@tabler/icons-react'
import { groupCommands, looksLikeIssueId } from './utils'

describe('looksLikeIssueId', () => {
  test('a pasted id is one, a long word that names a page is not', () => {
    expect(looksLikeIssueId(' 2a347428-41aa-4c55-9f1c-2b7e0d9a6c11 ')).toBe(true)
    expect(looksLikeIssueId('notifications')).toBe(false)
    expect(looksLikeIssueId('integrations')).toBe(false)
  })
})

describe('groupCommands', () => {
  test('keeps the fixed group order and drops empty groups', () => {
    const run = () => {}
    const grouped = groupCommands([
      { id: 'a', group: 'Actions', label: 'Toggle theme', icon: IconBug, run },
      { id: 'g', group: 'Go to', label: 'Issues', icon: IconBug, run },
    ])
    expect(grouped.map((entry) => entry.group)).toEqual(['Go to', 'Actions'])
  })
})
