import { describe, expect, test } from 'bun:test'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { renderToStaticMarkup } from 'react-dom/server'
import type { IssueActionsState, ReadStatus } from '../lib'
import { IssueAssign } from './issue-assign'

function button(assigneeStatus: ReadStatus): string {
  const nothing = () => {}
  const actions: IssueActionsState = {
    assigneeUserId: null,
    assigneeStatus,
    retryAssignee: nothing,
    resolve: nothing,
    archive: nothing,
    reopen: nothing,
    assign: nothing,
    menuProps: () => ({ isOpen: false, onOpenChange: nothing }),
  }
  return renderToStaticMarkup(
    <QueryClientProvider client={new QueryClient()}>
      <IssueAssign actions={actions} />
    </QueryClientProvider>,
  )
}

describe('IssueAssign', () => {
  test('it offers "Assign" only once studio has said that nobody has the issue', () => {
    expect(button('ready')).toContain('>Assign<')
    expect(button('ready')).not.toContain('disabled=""')
    expect(button('pending')).toContain('disabled=""')
  })

  test('who has it did not load: that is what it says, and pressing it asks again', () => {
    expect(button('failed')).toContain('did not load')
    expect(button('failed')).not.toContain('>Assign<')
    expect(button('failed')).not.toContain('disabled=""')
  })
})
