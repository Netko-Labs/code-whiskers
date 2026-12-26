import { afterEach, expect, mock, spyOn, test } from 'bun:test'
import { closeWindow, openWindow } from '@/shared/open-window'
import { renderPage } from '@/shared/render-page'
import { issueRow } from '../../../shared/console-fixtures'
import { useConsoleStore } from '../../../use-console-store'
import type { IssueListState, IssueSelection } from '../types'
import { useBulkActions } from './use-bulk-actions'

const ISSUES = [issueRow(), issueRow({ id: 'issue-2', projectId: '2' })]

afterEach(() => {
  mock.restore()
  closeWindow()
  Reflect.deleteProperty(globalThis, 'document')
  useConsoleStore.setState({ toast: null })
})

/** Two issues of two projects are resolved, and studio refuses the first project's. */
async function resolveBoth() {
  const answer = Promise.withResolvers<Response>()
  spyOn(globalThis, 'fetch').mockImplementation((async (_url: string, init: RequestInit) =>
    String(init.body).includes('issue-1')
      ? answer.promise
      : Response.json({ issues: [], mirrored: true })) as unknown as typeof fetch)
  let picked = ISSUES.map(({ id }) => id)
  const selection = {
    clear: () => {
      picked = []
    },
    set: (ids: string[]) => {
      picked = ids
    },
  } as IssueSelection
  let bulk: ReturnType<typeof useBulkActions> | undefined
  const Bar = () => {
    bulk = useBulkActions(ISSUES, {} as IssueListState, selection)
    return null
  }
  await renderPage(<Bar />)
  openWindow()
  Object.assign(globalThis, { document: new EventTarget() })
  const isAnswered = bulk?.resolve('now')
  return {
    pickedNow: () => picked,
    refuse: async () => {
      answer.resolve(new Response('', { status: 503 }))
      await isAnswered
    },
  }
}

test('a decision lets go of the picks, and what was refused is picked again', async () => {
  const page = await resolveBoth()
  expect(page.pickedNow()).toEqual([])
  await page.refuse()
  expect(page.pickedNow()).toEqual(['issue-1'])
})

test('whoever pressed something before the answer finds nothing picked', async () => {
  const page = await resolveBoth()
  document.dispatchEvent(new Event('keydown'))
  await page.refuse()
  expect(page.pickedNow()).toEqual([])
})
