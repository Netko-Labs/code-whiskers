import { beforeEach, expect, test } from 'bun:test'
import { emptyTestDatabase } from '@code-whiskers/test-db'
import { IssueListQuerySchema } from '@code-whiskers/whiskers-domain'
import { db } from '@code-whiskers/whiskers-repository'
import { insertProject } from '../src/mutations'
import { ingestEvent } from '../src/mutations/tracker/ingest-event'
import { getIssues, getLogs } from '../src/queries'
import { ingestLogs } from '../src/telemetry'

const PROJECT = '7'
const LINES = 'Command failed:  100% of the disk\n\tfatal: no space_left\u202f(code 1)'
const OTHERS = [
  'Command failed: 1000 of the disks fatal: no spaceleft (code 1)',
  'Command failed: 100% of the old disk is fatal: no space_left at all',
]

beforeEach(async () => {
  await emptyTestDatabase(db)
  await insertProject({ id: PROJECT, name: 'web', publicKey: 'k'.repeat(32) })
  const line = { service: 'git', level: 'ERROR', severity: 17, environment: null }
  for (const message of [LINES, ...OTHERS]) {
    await ingestEvent(PROJECT, { exception: { values: [{ type: 'Error', value: message }] } })
    await ingestLogs(PROJECT, [{ ...line, message, timestamp: new Date() }])
  }
})

const issues = async (q: string) => {
  const found = await getIssues({ query: IssueListQuerySchema.parse({ q, status: 'all' }) })
  return found?.issues.map(({ title }) => title)
}
const lines = async (query: string) => (await getLogs({ query })).map(({ message }) => message)

// A field of one line makes a blank of the line break in what is pasted into it.
test.each([
  ['with a blank for the line break', LINES.replace('\n', ' ')],
  ['as it was copied', LINES],
  ['as a page shows it', LINES.replace(/\s+/g, ' ')],
  ['a part across the break, in other letters', 'DISK FATAL: no'],
  ['a part of one line', '100% of the disk'],
  ['a part with characters that mean something to Postgres', 'space_left (code 1)'],
])('a text of several lines is found by what one pastes: %s', async (_how, pasted) => {
  expect(await issues(pasted)).toEqual([`Error: ${LINES}`])
  expect(await lines(pasted)).toEqual([LINES])
})

test('its words in another order, or with one left out, are another text', async () => {
  for (const words of ['fatal: Command failed:', 'Command failed: of the disk']) {
    expect(await issues(words)).toEqual([])
    expect(await lines(words)).toEqual([])
  }
})
