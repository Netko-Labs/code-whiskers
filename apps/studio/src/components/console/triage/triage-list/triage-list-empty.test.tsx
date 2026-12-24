import { describe, expect, test } from 'bun:test'
import { renderToStaticMarkup } from 'react-dom/server'
import type { CountSource } from '../../shared/console-data'
import type { TriageListEmptyProps } from '../lib'
import { TriageListEmpty } from './triage-list-empty'

const empty = (missing: CountSource[], patch: Partial<TriageListEmptyProps> = {}) =>
  renderToStaticMarkup(
    <TriageListEmpty
      bucket="inbox"
      isFiltered={false}
      missing={missing}
      isCut={false}
      onRetry={() => {}}
      {...patch}
    />,
  )

describe('TriageListEmpty', () => {
  test('an inbox with one list unread is not inbox zero, and can be asked again', () => {
    const html = empty(['logs'])
    expect(html).toContain('Log patterns did not load')
    expect(html).toContain('Try again')
    expect(html).not.toContain('Inbox zero')
  })

  test('without the decisions nobody knows what is assigned, so it does not say nothing is', () => {
    const html = empty(['decisions'])
    expect(html).toContain('Decisions did not load')
    expect(html).toContain('what is assigned, snoozed and done')
  })

  test('past more issues than were read, no match among them is not no match at all', () => {
    expect(empty([], { isFiltered: true })).not.toContain('latest issues')
    expect(empty([], { isFiltered: true, isCut: true })).toContain('Only the latest issues')
  })

  test('a worker that is down says what to check', () => {
    const html = empty(['issues', 'reviews', 'logs'])
    expect(html).toContain('Whiskers is not answering')
    expect(html).toContain('WHISKERS_URL')
  })
})
