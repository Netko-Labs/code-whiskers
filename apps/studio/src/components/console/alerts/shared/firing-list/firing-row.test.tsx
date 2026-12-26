import { expect, test } from 'bun:test'
import { DataList } from '@/components/shared/data-list'
import { type AlertFiring, alertRulesQuery } from '@/integrations/alerts-api'
import { renderPage, wordsOf } from '@/shared/render-page'
import { ruleRow } from '../../../shared/console-fixtures'
import { FiringRow } from './firing-row'

const FIRING: AlertFiring = {
  id: 'firing-1',
  ruleId: 'rule-1',
  ruleName: 'Production issues',
  installationId: 1,
  trigger: 'new_issue',
  subjectKind: 'issue',
  subjectRef: 'issue-1',
  projectId: null,
  title: 'New issue in storefront',
  text: 'TypeError',
  url: null,
  status: 'failed',
  deliveries: [],
  createdAt: new Date('2026-10-05T10:00:00Z'),
}

test('an alert is one row to the arrow keys, however many links it holds, all under the filter bar', async () => {
  const html = await renderPage(
    <DataList label="Alert activity">
      <FiringRow firing={FIRING} isRuleShown />
      <FiringRow firing={{ ...FIRING, id: 'firing-2' }} isRuleShown />
    </DataList>,
  )
  expect(html.match(/href="\/console\/issues\/issue-1"/g)).toHaveLength(2)
  expect(html.match(/href="\/console\/alerts\/rule-1"/g)).toHaveLength(2)
  expect(html.match(/data-slot="data-row"/g)).toHaveLength(2)
  expect(html).not.toContain('z-10')
})

test('what broke and its rule are told in their own direction, and what broke is cut at its end', async () => {
  const firing = { ...FIRING, text: 'שגיאה בטעינת העמוד', ruleName: 'שגיאות!' }
  const html = await renderPage(<FiringRow firing={firing} isRuleShown />)
  expect(html).toContain('<bdi>שגיאות!</bdi>')
  expect(html).toMatch(/<span dir="auto" class="[^"]*truncate[^"]*">שגיאה/)
})

test.each([
  ['failed', 1, ['Send again']],
  ['partial', 1, ['Send again']],
  ['undelivered', 0, ['Choose a destination']],
  ['delivered', 1, []],
] as const)(
  '%s, with %i to tell today, an alert offers %j',
  async (status, destinationCount, offered) => {
    const html = await renderPage(<FiringRow firing={{ ...FIRING, status }} isRuleShown />, {
      seed: (client) =>
        client.setQueryData(alertRulesQuery().queryKey, [ruleRow({ destinationCount })]),
    })
    const words = wordsOf(html)
    const offers = ['Send again', 'Choose a destination'].filter((offer) => words.includes(offer))
    expect(offers).toEqual([...offered])
  },
)

test('a name without spaces wraps within the firing row', async () => {
  const ruleName = 'a'.repeat(80)
  const html = await renderPage(<FiringRow firing={{ ...FIRING, ruleName }} isRuleShown />)
  expect(html).toMatch(
    new RegExp(`<span class="[^"]*wrap-anywhere[^"]*"><a [^>]+><bdi>${ruleName}</bdi>`),
  )
})
