import { afterEach, expect, mock, spyOn, test } from 'bun:test'
import { drawnBy } from '@/shared/drawn-by'
import { closeWindow, openWindow } from '@/shared/open-window'
import { renderPage } from '@/shared/render-page'
import { ConfirmDialog } from '../../shared/confirm-dialog'
import { useConsoleStore } from '../../use-console-store'
import { issueWith } from '../lib/utils/test-fixtures'
import { IssueActions } from './issue-actions'
import { IssueDeleteDialog } from './issue-delete-dialog'
import { IssuePutAway } from './issue-put-away'

const asking = async () => {
  const issue = issueWith({ title: `Boom ${'x'.repeat(5_000)}`, eventCount: 12 })
  const actions = await drawnBy(IssueActions, { issue, isPage: true })
  const dialog = await drawnBy(IssueDeleteDialog, actions.propsOf(IssueDeleteDialog))
  return { press: actions.propsOf(IssuePutAway).onDelete, question: dialog.propsOf(ConfirmDialog) }
}

afterEach(() => {
  mock.restore()
  closeWindow()
  useConsoleStore.getState().clearToast()
})

test('an issue goes with the yes to a question, not with the press that asks it', async () => {
  const refused = new Response('Forbidden', { status: 403 })
  const sent = spyOn(globalThis, 'fetch').mockResolvedValue(refused)
  const { press, question } = await asking()
  openWindow()
  press?.()
  await Bun.sleep(5)
  expect(sent).not.toHaveBeenCalled()
  question.onConfirm()
  await Bun.sleep(5)
  expect(sent).toHaveBeenCalledTimes(1)
})

test('the question names the issue, what goes with it, and that nothing brings it back', async () => {
  const { question } = await asking()
  expect(question.title).toStartWith('Delete the issue Boom x')
  expect(question.title.length).toBeLessThan(100)
  const words = await renderPage(question.children)
  expect(words).toStartWith('Its 12 events are deleted')
  expect(words).toEndWith('This cannot be undone.')
})
