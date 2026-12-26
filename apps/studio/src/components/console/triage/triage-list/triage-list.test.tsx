import { afterEach, beforeEach, expect, setSystemTime, test } from 'bun:test'
import type { QueryClient } from '@tanstack/react-query'
import { whiskersLogPatternsQuery } from '@/integrations/whiskers'
import { failRead } from '@/shared/fail-read'
import { renderPage, wordsOf } from '@/shared/render-page'
import { AT, issueRow, pullRow, seedConsole, triageRecord } from '../../shared/console-fixtures'
import { UNSCOPED } from '../../shared/console-scope'
import { TriageView } from '../triage-view'

beforeEach(() => setSystemTime(AT))
afterEach(() => setSystemTime())

const LOGS = whiskersLogPatternsQuery(UNSCOPED.projectIds).queryKey

const inboxWith = (change: (queryClient: QueryClient) => void) =>
  renderPage(<TriageView bucket="inbox" search={{}} />, {
    seed: (queryClient) => {
      seedConsole(queryClient, {
        waiting: [issueRow({ title: 'JobStalledError' })],
        pulls: [pullRow({ title: 'Round tax per line' })],
      })
      change(queryClient)
    },
  })

test('the rows come in together: none stands there to be pushed from under a tap', async () => {
  const html = await inboxWith((queryClient) => queryClient.removeQueries({ queryKey: LOGS }))
  expect(html).toContain('data-slot="skeleton"')
  expect(wordsOf(html)).not.toMatch(/JobStalledError|Round tax per line/)
})

test('a list that failed is not waited for', async () => {
  const words = wordsOf(await inboxWith((queryClient) => failRead(queryClient, LOGS)))
  expect(words).toContain('JobStalledError')
  expect(words).toContain('Round tax per line')
})

test('who has an item has their place in its row before their name is known', async () => {
  const html = await inboxWith((queryClient) => {
    const pull = pullRow({ title: 'Round tax per line' })
    const itemRef = `#${pull.number}`
    seedConsole(queryClient, {
      pulls: [pull],
      records: [
        triageRecord({ scope: `${pull.owner}/${pull.repo}`, itemRef, assigneeUserId: 'ada' }),
      ],
    })
  })
  expect(wordsOf(html)).toContain('assigned to A teammate')
})

test('where a row folds the place at the end of its line is not what is cut', async () => {
  const html = await inboxWith(() => undefined)
  const [, line = ''] =
    html.match(/data-slot="row-description"([^>]*)>(?:(?!row-title).)*project 1</) ?? []
  expect(line).toContain('@max-2xl/list:whitespace-normal')
})
