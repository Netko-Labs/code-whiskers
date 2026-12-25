import { afterEach, beforeEach, expect, setSystemTime, test } from 'bun:test'
import { whiskersIssuesQuery } from '@/integrations/whiskers'
import { failRead } from '@/shared/fail-read'
import { renderPage } from '@/shared/render-page'
import { WAITING_ISSUE_QUERY } from '../../../shared/console-data'
import {
  AT,
  type ConsoleSeed,
  issueRow,
  pullRow,
  seedConsole,
} from '../../../shared/console-fixtures'
import type { TriageBucket } from '../../../shared/console-model'
import { useTriageTitle } from './use-triage-title'

beforeEach(() => setSystemTime(AT))
afterEach(() => setSystemTime())

function Probe({ bucket }: { bucket: TriageBucket }) {
  return <output>{useTriageTitle(bucket)}</output>
}

const titleWith = async (seed: ConsoleSeed, bucket: TriageBucket = 'inbox', hasFailed = false) => {
  const html = await renderPage(<Probe bucket={bucket} />, {
    search: '?filter=errors&q=cart',
    seed: (queryClient) => {
      seedConsole(queryClient, seed)
      if (!hasFailed) return
      const { queryKey } = whiskersIssuesQuery(WAITING_ISSUE_QUERY)
      queryClient.removeQueries({ queryKey, exact: true })
      failRead(queryClient, queryKey)
    },
  })
  return html.replace(/<[^>]*>/g, '')
}

test('the tab says how much waits, whatever tab or words narrow the list', async () => {
  expect(await titleWith({ waiting: [issueRow()], pulls: [pullRow()] })).toBe('Inbox (2)')
})

test('a tab without a number has nothing waiting, or does not know', async () => {
  expect(await titleWith({})).toBe('Inbox')
  expect(await titleWith({ waiting: [issueRow()] }, 'assigned')).toBe('Assigned to me')
  expect(await titleWith({ pulls: [pullRow()] }, 'inbox', true)).toBe('Inbox')
})
