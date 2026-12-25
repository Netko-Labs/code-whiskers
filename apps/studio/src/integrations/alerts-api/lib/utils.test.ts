import { expect, test } from 'bun:test'
import { firingsPath } from './utils'

test('the alerts of a rule, of a place, or all of them', () => {
  expect(firingsPath({ ruleId: 'r1' })).toBe('/alerts/firings?limit=50&ruleId=r1')
  expect(firingsPath({ organization: 'acme' })).toBe('/alerts/firings?limit=100&organization=acme')
  expect(firingsPath({ repository: 'acme/web', projectIds: ['7', '9'] })).toBe(
    '/alerts/firings?limit=100&repository=acme%2Fweb&projectIds=7%2C9',
  )
  expect(firingsPath({})).toBe('/alerts/firings?limit=100')
})
