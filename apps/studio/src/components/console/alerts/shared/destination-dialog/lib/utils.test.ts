import { describe, expect, test } from 'bun:test'
import type { Integration } from '@/integrations/studio-api'
import { keepHint, kindOf, patchOf, problemsOf } from './utils'

const OPS: Integration = {
  id: 'ops',
  installationId: 1,
  organization: 'acme',
  kind: 'slack',
  name: '#ops',
  urlHost: 'hooks.slack.com',
  lastDeliveredAt: null,
  lastError: null,
  createdAt: new Date('2026-10-05T00:00:00Z'),
}

test('the address says which format it wants', () => {
  expect(kindOf(' https://hooks.slack.com/services/T0/B0/x ')).toBe('slack')
  expect(kindOf('https://canary.discord.com/api/webhooks/1/x')).toBe('discord')
  expect(kindOf('https://hooks.slack.com.example.com/x')).toBe('webhook')
  expect(kindOf('hooks.slack')).toBeNull()
})

describe('problemsOf', () => {
  test('says what is missing in the field it is missing from', () => {
    expect(problemsOf({ name: ' ', url: '' }, false)).toEqual({
      name: expect.stringContaining('name'),
      url: 'Paste the webhook URL.',
    })
    expect(problemsOf({ name: '#ops', url: 'http://example.com' }, false).url).toContain('https://')
    expect(problemsOf({ name: '#ops', url: 'example' }, true).url).toContain('not a URL')
  })

  test('a blank address is no problem while editing: the stored one stays', () => {
    expect(problemsOf({ name: '#ops', url: '' }, true)).toEqual({})
  })
})

test('a blank address keeps the stored one only while that can be read', () => {
  expect(keepHint(OPS)).toBe('Leave it empty to keep hooks.slack.com.')
  expect(keepHint({ ...OPS, isReadable: false })).toContain('paste it again')
})

test('a rename sends the name alone, and an untouched form sends nothing', () => {
  expect(patchOf(OPS, { name: '#oncall ', url: '' }, 'slack')).toEqual({ name: '#oncall' })
  expect(patchOf(OPS, { name: '#ops', url: ' ' }, 'slack')).toBeNull()
})
