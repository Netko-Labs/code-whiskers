import { expect, test } from 'bun:test'
import type { WhiskersIssue } from '@/integrations/whiskers'
import { renderPage } from '@/shared/render-page'
import { IssueBulkBar } from './issue-bulk-bar'
import type { IssueListState, IssueSelection } from './lib'

const ISSUE = {
  id: '1',
  projectId: '7',
  status: 'unresolved',
  badges: [],
} as unknown as WhiskersIssue

const offered = async (total: number, picked = 1) => {
  const html = await renderPage(
    <IssueBulkBar
      issues={Array.from({ length: picked }, () => ISSUE)}
      list={{ total } as IssueListState}
      selection={{} as IssueSelection}
    />,
  )
  return html.replace(/<[^>]*>/g, '')
}

test('a list too long to select at once offers its first part, and says of how many', async () => {
  expect(await offered(214)).toContain('Select all 214')
  expect(await offered(4312)).toContain('Select first 1,000 of 4,312')
})

test('nothing more is offered once all of it, or the most of it, is picked', async () => {
  expect(await offered(2, 2)).not.toContain('Select')
  expect(await offered(4312, 1000)).not.toContain('Select')
})
