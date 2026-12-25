import { expect, test } from 'bun:test'
import { renderPage } from '@/shared/render-page'
import { issueWith } from '../lib/utils/test-fixtures'
import { IssueActions } from './issue-actions'

test.each([
  ['unresolved', 'Resolve'],
  ['resolved', 'Reopen'],
] as const)(
  'an %s issue: what a press exchanges stands in a group that keeps the focus',
  async (status, word) => {
    const html = await renderPage(<IssueActions issue={issueWith({ status })} />)
    expect(html).toMatch(
      new RegExp(`^<div role="group" aria-label="Actions" tabindex="-1".*${word}`),
    )
  },
)
