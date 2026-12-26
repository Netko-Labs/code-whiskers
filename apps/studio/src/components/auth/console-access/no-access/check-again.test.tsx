import { expect, test } from 'bun:test'
import { renderToStaticMarkup } from 'react-dom/server'
import type { AccessCheck } from '../lib'
import { CheckAgain } from './check-again'

const REFUSED: AccessCheck = {
  state: 'refused',
  isChecking: false,
  checkedAt: new Date('2026-12-26T01:08:37Z'),
  waiting: [],
  reason: null,
  checkAgain: () => {},
}
const said = (patch: Partial<AccessCheck> = {}) =>
  renderToStaticMarkup(<CheckAgain check={{ ...REFUSED, ...patch }} />)

test('somebody who was let in a moment ago reads that it can take a minute', () => {
  expect(said()).toMatch(/Last checked at [\d:]+\. A change on GitHub can take a minute to show\./)
})

test('a check that failed says why, and nothing of a wait', () => {
  const failed = said({ state: 'unanswered', reason: 'Not checked: GitHub is down' })
  expect(failed).toContain('Not checked: GitHub is down')
  expect(failed).not.toContain('minute')
})
