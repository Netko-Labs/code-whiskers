import { expect, test } from 'bun:test'
import { renderToStaticMarkup } from 'react-dom/server'
import { finding, review } from '../review-fixtures'
import { FindingRow } from './finding-row'
import type { FindingRowProps } from './lib'

const FILE = 'src/components/orders/order-confirmation-line-items-table.tsx'
const TITLE =
  'The confirmation email prices each line in the currency of the shop, not in the one the shopper was charged in'

const row = (note?: FindingRowProps['note']) =>
  renderToStaticMarkup(
    <FindingRow
      slug="acme/web"
      onToggle={() => {}}
      note={note}
      entry={{
        finding: finding('a', TITLE, { file: FILE, line: 112 }),
        status: 'open',
        isDismissed: false,
        reportedBy: review('a', 1),
        settledBy: null,
      }}
    />,
  )
const cutIn = (html: string) =>
  [...html.matchAll(/class="[^"]*(?:truncate|line-clamp)[^"]*"[^>]*>([^<]*)/g)].map(
    ([, text]) => text,
  )

test('however narrow the row, only the folders of a path are cut, never its file or the title', () => {
  const html = row()
  expect(cutIn(html)).toEqual(['src/components/orders/'])
  expect(html).not.toContain('nowrap')
  expect(html).toContain(TITLE)
})

test('however long its note, the title keeps half the row', () => {
  const note = `withdrawn after an objection from ${'laptop-of-the-release-team-'.repeat(4)}`
  const html = row(note)
  expect(cutIn(html)).toEqual(['src/components/orders/', note, note])
  expect(html).toMatch(new RegExp(`class="[^"]*max-w-1/2[^"]*">${note}`))
})
