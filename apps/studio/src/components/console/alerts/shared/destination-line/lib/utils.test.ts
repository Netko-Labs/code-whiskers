import { expect, test } from 'bun:test'
import { placeOf } from './utils'

test('the host is named only when it says more than the service', () => {
  expect(placeOf({ kind: 'slack', urlHost: 'hooks.slack.com' })).toBe('Slack')
  expect(placeOf({ kind: 'discord', urlHost: 'discord.com' })).toBe('Discord')
  expect(placeOf({ kind: 'slack', urlHost: 'chat.acme.dev' })).toBe('Slack\u00a0· chat.acme.dev')
  expect(placeOf({ kind: 'webhook', urlHost: 'alerts.acme.dev' })).toBe(
    'Webhook\u00a0· alerts.acme.dev',
  )
})
