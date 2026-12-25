import { expect, test } from 'bun:test'
import { issueRow, pullRow } from '../../../shared/console-fixtures'
import { issueCommand, pullRequestCommand } from './found'

const issue = issueRow({ title: 'TypeError: total is undefined' })
const pull = pullRow({ title: 'Retry the checkout' })

test.each([
  ['an issue', (asked: string) => issueCommand(issue, 'web', asked).id, ['total', 'total is']],
  ['a pull request', (asked: string) => pullRequestCommand(pull, asked).id, ['retry', 'retry the']],
])(
  '%s found by its title stays the same row, one found by other words is a new one',
  (_, idOf, title) => {
    expect(new Set(['', ...title].map(idOf)).size).toBe(1)
    expect(idOf('createord')).not.toBe(idOf('createorder'))
  },
)
