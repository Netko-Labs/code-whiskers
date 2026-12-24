import { describe, expect, test } from 'bun:test'
import { SETTINGS_NAV } from '../values'
import { settingsLabelFor } from './settings'

describe('settingsLabelFor', () => {
  test('names settings tabs, ignoring a trailing slash', () => {
    expect(settingsLabelFor('/console/settings/api-keys')).toBe('API keys')
    expect(settingsLabelFor('/console/settings/account/')).toBe('Account')
  })

  test('pages the rail only links to are not settings tabs', () => {
    expect(settingsLabelFor('/console/projects')).toBeUndefined()
    expect(settingsLabelFor('/console/settings/nope')).toBeUndefined()
  })
})

test('the rail calls a page what the page calls itself; Notifications is the bell', () => {
  const labels = SETTINGS_NAV.flatMap(({ entries }) => entries).map(({ label }) => label)
  expect(labels).toContain('Alert destinations')
  expect(labels).not.toContain('Notifications')
})
