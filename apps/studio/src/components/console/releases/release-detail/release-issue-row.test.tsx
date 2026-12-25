import { expect, test } from 'bun:test'
import { renderPage } from '@/shared/render-page'
import { issueRow } from '../../shared/console-fixtures'
import { ReleaseIssueRow } from './release-issue-row'

test('where a row is narrow the folders of an issue go, and its function stays', async () => {
  const issue = issueRow({ culprit: '/srv/shop/src/Cart.php:Shop\\Cart::loadPrices' })
  const html = await renderPage(<ReleaseIssueRow issue={issue} />)
  expect(html).toContain('>Cart.php:Shop\\Cart::loadPrices</span>')
  expect(html).toContain('@max-2xl/list:hidden">/srv/shop/src/</span>')
})
