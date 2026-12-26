import { afterEach, beforeEach, expect, setSystemTime, test } from 'bun:test'
import { ownWrite } from '@/integrations/own-writes'
import { renderPage } from '@/shared/render-page'
import { AT, issueRow, itemsOf, recordsOf, seedConsole } from '../../../shared/console-fixtures'
import { UNSCOPED } from '../../../shared/console-scope'
import type { TriageEntry } from '../types'
import { entriesOf } from '../utils'
import { useTriageEntries } from './use-triage-entries'

beforeEach(() => setSystemTime(AT))
afterEach(() => setSystemTime())

const [OPEN] = entriesOf(
  itemsOf({ waiting: [issueRow({ id: 'read' })] }),
  recordsOf(),
  UNSCOPED,
  AT,
) as [TriageEntry]

function Probe({ isBack }: { isBack: boolean }) {
  const { follow } = useTriageEntries('inbox', false)
  return <output>{follow(OPEN, isBack).isDealtWith ? 'leads on' : 'stays'}</output>
}

/** What becomes of the pane once the lists say that the issue it shows is resolved. */
const afterResolving = async (isBack = false) => {
  const html = await renderPage(<Probe isBack={isBack} />, {
    seed: (queryClient) =>
      seedConsole(queryClient, { waiting: [issueRow({ id: 'read', status: 'resolved' })] }),
  })
  return html.replace(/<[^>]*>/g, '')
}

test('an issue that somebody resolves leads on for the tab that is doing it, and for no other', async () => {
  expect(await afterResolving()).toBe('stays')
  expect(await afterResolving(true)).toBe('leads on')
  const { promise, resolve } = Promise.withResolvers<void>()
  const write = ownWrite(['read'], () => promise)
  expect(await afterResolving()).toBe('leads on')
  resolve()
  await write
})
