import { expect, test } from 'bun:test'
import { renderToStaticMarkup } from 'react-dom/server'
import { PageTabs } from './page-tabs'

test('a word as short as "All" answers a finger on 40px and stays on the gutter', () => {
  const items = [{ key: 'all', label: 'All', isActive: true, onSelect: () => undefined }]
  const html = renderToStaticMarkup(<PageTabs label="Kind" items={items} />)
  expect(html).toContain('pointer-coarse:before:left-[min(0px,calc(100%-40px))]')
  expect(html).not.toContain('min-w-10')
})
