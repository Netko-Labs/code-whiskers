import { expect, test } from 'bun:test'
import { renderToStaticMarkup } from 'react-dom/server'
import { renderPage } from '@/shared/render-page'
import { PageTabs } from './page-tabs'

test('a word as short as "All" answers a finger on 40px and stays on the gutter', () => {
  const items = [{ key: 'all', label: 'All', isActive: true, onSelect: () => undefined }]
  const html = renderToStaticMarkup(<PageTabs label="Kind" items={items} />)
  expect(html).toContain('pointer-coarse:before:left-[min(0px,calc(100%-40px))]')
  expect(html).not.toContain('min-w-10')
})

test('a tab that is a page of its own opens in another window like any link', async () => {
  const items = [
    { key: 'rules', label: 'Rules', isActive: true, to: '/console/alerts' as const },
    {
      key: 'activity',
      label: 'Activity',
      isActive: false,
      to: '/console/alerts/activity' as const,
    },
  ]
  const html = await renderPage(<PageTabs label="Alerts" items={items} />)
  expect(html).toContain('href="/console/alerts/activity"')
  expect(html.match(/aria-current="page"/g)).toHaveLength(1)
})
