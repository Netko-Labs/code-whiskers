import { expect, test } from 'bun:test'
import { renderPage } from '@/shared/render-page'
import { ConsoleTopbar } from './console-topbar'

test('where the bar is short of room the name of the page gives way, never its buttons', async () => {
  const html = await renderPage(<ConsoleTopbar />)
  expect(html).toMatch(/<nav[^>]*class="min-w-0"/)
  expect(html).toMatch(/<div class="ml-auto flex shrink-0 /)
})
