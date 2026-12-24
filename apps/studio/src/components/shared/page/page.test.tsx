import { expect, test } from 'bun:test'
import { renderToStaticMarkup } from 'react-dom/server'
import { Page } from './page'

test('text for screen readers is positioned against the page, not against the shell around it', () => {
  const html = renderToStaticMarkup(<Page>rows</Page>)
  expect(html).toMatch(/class="[^"]*\brelative\b[^"]*\boverflow-y-auto\b/)
})
