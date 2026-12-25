import { describe, expect, test } from 'bun:test'
import { drawnBy } from '@/shared/drawn-by'
import { renderPage } from '@/shared/render-page'
import { RowMenuDelete } from '../../shared/row-menu'
import { issueWith } from '../lib/utils/test-fixtures'
import { IssueActions } from './issue-actions'
import { IssuePutAway } from './issue-put-away'
import { IssueReopen } from './issue-reopen'

describe.each([
  ['unresolved', 'Resolve', IssuePutAway],
  ['resolved', 'Reopen', IssueReopen],
] as const)('an issue that is %s', (status, word, Decision) => {
  const issue = issueWith({ status })
  const decisionOn = async ({ isPage }: { isPage: boolean }) =>
    (await drawnBy(IssueActions, { issue, isPage })).propsOf(Decision)

  test('what a press exchanges stands in a group that keeps the focus', async () => {
    const html = await renderPage(<IssueActions issue={issue} isPage={false} />)
    expect(html).toMatch(
      new RegExp(`^<div role="group" aria-label="Actions" tabindex="-1".*${word}`),
    )
  })

  test('its page offers to delete it, last in the menu beside the decision', async () => {
    const props = await decisionOn({ isPage: true })
    expect(props.onDelete).toBeFunction()
    const decision = await drawnBy(Decision, props)
    expect(decision.propsOf(RowMenuDelete)).toEqual({
      onClick: props.onDelete,
      children: 'Delete issue',
    })
  })

  test('the pane beside a list does not', async () => {
    const props = await decisionOn({ isPage: false })
    expect(props.onDelete).toBeUndefined()
    const decision = await drawnBy(Decision, props)
    expect(() => decision.propsOf(RowMenuDelete)).toThrow()
  })
})
