import { describe, expect, test } from 'bun:test'
import { looksLikeIssueId, needleOf } from './match'

describe('needleOf', () => {
  test('a pull request pasted from GitHub is looked for by its name', () => {
    expect(needleOf(' https://github.com/acme/web-app/pull/128/files ')).toBe('acme/web-app#128')
    expect(needleOf('stripe checkout')).toBe('stripe checkout')
  })
})

describe('looksLikeIssueId', () => {
  test('a pasted id is one, a long word that names a page is not', () => {
    expect(looksLikeIssueId(' 2a347428-41aa-4c55-9f1c-2b7e0d9a6c11 ')).toBe(true)
    expect(looksLikeIssueId('notifications')).toBe(false)
    expect(looksLikeIssueId('integrations')).toBe(false)
  })
})
