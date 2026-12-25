import { expect, test } from 'bun:test'
import { issueDeletionWords } from './deletion'

test('the question counts what goes, and names what comes again and what stays', () => {
  const words = issueDeletionWords({ eventCount: 100_000 })
  expect(words).toStartWith('Its 100,000 events are deleted')
  expect(words).toContain('every comment, decision and alert about it')
  expect(words).toContain('The same error opens a new issue')
  expect(words).toContain('Logs, traces and the messages an alert already sent stay')
  expect(issueDeletionWords({ eventCount: 1 })).toStartWith('Its 1 event is deleted')
})
