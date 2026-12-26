import { expect, test } from 'bun:test'
import { renderPage } from '@/shared/render-page'
import { patternRow } from '../../../shared/console-fixtures'
import { useLogsExplorer } from '../lib'
import { PatternRowDetail } from './pattern-row-detail'

test.each([
  ['charge <id> timed out', 'Show these lines'],
  ['<n> <id>', 'Show lines from this service'],
  ['', 'Show lines from this service'],
])('the link for "%s" says what it can search for', async (pattern, words) => {
  const Detail = () => (
    <PatternRowDetail
      pattern={patternRow({ pattern })}
      explorer={useLogsExplorer({ view: 'patterns' })}
    />
  )
  expect(await renderPage(<Detail />)).toContain(words)
})
