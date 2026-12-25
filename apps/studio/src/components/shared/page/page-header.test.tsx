import { expect, test } from 'bun:test'
import { renderToStaticMarkup } from 'react-dom/server'
import { PageHeader } from './page-header'

test('a title reads in its own direction, and one line of it stands beside its ring', () => {
  const html = renderToStaticMarkup(<PageHeader title="שגיאה בתשלום" meta="checkout" />)
  const [, title = ''] = html.match(/<h1 dir="auto" class="([^"]*)">שגיאה/) ?? []
  expect(title.split(' ')).toContain('self-start')
  expect(title.split(' ')).toContain('max-w-full')
})

test('buttons that do not fit beside each other take a line more, and none runs off the page', () => {
  const html = renderToStaticMarkup(<PageHeader title="TypeError" actions={<b>Resolve</b>} />)
  const [, row = ''] = html.match(/class="([^"]*)"><b>Resolve/) ?? []
  expect(row.split(' ')).toContain('flex-wrap')
  expect(row.split(' ')).toContain('max-w-full')
})
