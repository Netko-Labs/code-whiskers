import { expect, test } from 'bun:test'
import { renderPage } from '@/shared/render-page'
import { ConsoleBreadcrumbs } from './console-breadcrumbs'
import { ConsoleTopbar } from './console-topbar'

test('where the bar is short of room the name of the page gives way, never its buttons', async () => {
  const html = await renderPage(<ConsoleTopbar />)
  expect(html).toMatch(/<nav[^>]*class="min-w-0"/)
  expect(html).toMatch(/<div class="ml-auto flex shrink-0 /)
})

test('the way up answers a finger, also where its name is cut', async () => {
  const crumbs = [{ label: 'Issues', to: '/console/issues' }, { label: '01234567' }]
  const html = await renderPage(<ConsoleBreadcrumbs crumbs={crumbs} />)
  expect(html).toMatch(/<a [^>]*class="[^"]*truncate[^"]*tap-room[^"]*"[^>]*>Issues</)
})
