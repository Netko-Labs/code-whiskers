import { expect, test } from 'bun:test'
import { alertRuleQuery } from '@/integrations/alerts-api'
import { renderPage } from '@/shared/render-page'
import { ruleRow } from '../../../shared/console-fixtures'
import { useRuleName } from './use-rule-name'

function Name({ pathname }: { pathname: string }) {
  return <p>{useRuleName(pathname) ?? 'unknown'}</p>
}

test('the trail calls a rule by its name once the page has read it, and asks for nothing itself', async () => {
  const at = (pathname: string) =>
    renderPage(<Name pathname={pathname} />, {
      seed: (queryClient) =>
        queryClient.setQueryData(alertRuleQuery('r1').queryKey, ruleRow({ name: 'Loud ones' })),
    })
  expect(await at('/console/alerts/r1')).toContain('Loud ones')
  expect(await at('/console/alerts/r2')).toContain('unknown')
  expect(await at('/console/alerts')).toContain('unknown')
})
