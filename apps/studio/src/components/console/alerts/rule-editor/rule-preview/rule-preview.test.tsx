import { expect, test } from 'bun:test'
import { renderToStaticMarkup } from 'react-dom/server'
import { proseOf, renderPage } from '@/shared/render-page'
import type { PreviewedRule, RecentMatch } from './lib'
import { RecentMatches } from './recent-matches'
import { RulePreview } from './rule-preview'

const RULE: PreviewedRule = {
  triggers: ['new_issue'],
  windowMinutes: 60,
  projectIds: [],
  environment: null,
  minLevel: null,
  release: null,
}

const whileSilent = (rule: PreviewedRule) =>
  renderToStaticMarkup(
    <RulePreview preview={{ status: 'unavailable', retry: () => {} }} rule={rule} />,
  )

test('only a rule for any project is promised a save while whiskers is silent', () => {
  expect(whileSilent(RULE)).toContain('The rule can still be saved.')
  const html = whileSilent({ ...RULE, projectIds: ['7'] })
  expect(proseOf(html)).toContain('The server did not answer, so this cannot be tried on')
  expect(html).not.toContain('can still be saved')
})

test('a condition the worker refuses says why, and promises neither another try nor a save', () => {
  const reason = 'Text cannot hold a NUL character.'
  const html = renderToStaticMarkup(
    <RulePreview preview={{ status: 'refused', reason }} rule={RULE} />,
  )
  expect(html).toContain(reason)
  expect(html).not.toMatch(/not answering|<button|can still be saved/)
})

test('what most rules answer has its room before the week is counted, so what follows stays', () => {
  const html = renderToStaticMarkup(<RulePreview preview={{ status: 'loading' }} rule={RULE} />)
  expect(html.match(/data-slot="row-text"/g)).toHaveLength(2)
})

test('an issue that was new and came back is two rows that can be told apart', async () => {
  const row = (at: string, isReturn?: boolean): RecentMatch => ({
    at: new Date(at),
    kind: 'issue',
    ref: 'i1',
    title: 'boom',
    isReturn,
  })
  const listOf = (matches: RecentMatch[]) =>
    renderPage(
      <RecentMatches matches={matches} total={{ count: matches.length, isCapped: false }} />,
    )
  const back = row('2026-12-23T10:00:00Z', true)
  const both = await listOf([back, row('2026-12-21T10:00:00Z')])
  expect(both.match(/came back/g)).toHaveLength(1)
  expect(await listOf([back])).not.toContain('came back')
})
