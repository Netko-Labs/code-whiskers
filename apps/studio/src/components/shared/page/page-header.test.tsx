import { expect, test } from 'bun:test'
import { renderToStaticMarkup } from 'react-dom/server'
import { PageHeader } from './page-header'

test('buttons that do not fit beside each other take a line more, and none runs off the page', () => {
  const html = renderToStaticMarkup(<PageHeader title="TypeError" actions={<b>Resolve</b>} />)
  const [, row = ''] = html.match(/class="([^"]*)"><b>Resolve/) ?? []
  expect(row.split(' ')).toContain('flex-wrap')
  expect(row.split(' ')).toContain('max-w-full')
})
