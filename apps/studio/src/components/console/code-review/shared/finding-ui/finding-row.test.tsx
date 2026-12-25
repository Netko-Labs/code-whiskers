import { expect, test } from 'bun:test'
import { renderToStaticMarkup } from 'react-dom/server'
import { finding, review } from '../review-fixtures'
import { FindingRow } from './finding-row'

const FILE = 'src/components/orders/order-confirmation-line-items-table.tsx'
const TITLE =
  'The confirmation email prices each line in the currency of the shop, not in the one the shopper was charged in'

test('however narrow the row, only the folders of a path are cut, never its file or the title', () => {
  const html = renderToStaticMarkup(
    <FindingRow
      slug="acme/web"
      onToggle={() => {}}
      entry={{
        finding: finding('a', TITLE, { file: FILE, line: 112 }),
        status: 'open',
        isDismissed: false,
        reportedBy: review('a', 1),
        settledBy: null,
      }}
    />,
  )
  const cut = [...html.matchAll(/class="[^"]*(?:truncate|line-clamp|nowrap)[^"]*"[^>]*>([^<]*)/g)]
  expect(cut.map(([, text]) => text)).toEqual(['src/components/orders/'])
  expect(html).toContain(TITLE)
})
