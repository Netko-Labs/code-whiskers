import { expect, test } from 'bun:test'
import { renderPage } from '@/shared/render-page'
import { ThemeChoice } from './theme-choice'

test('the server says no theme is chosen: the browser would keep a wrong answer', async () => {
  const html = await renderPage(<ThemeChoice />)
  expect(html).toContain('role="radiogroup" aria-label="Theme"')
  expect(html).not.toContain('aria-checked="true"')
})
