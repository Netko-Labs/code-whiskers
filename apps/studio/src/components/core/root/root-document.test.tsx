import { expect, test } from 'bun:test'
import { renderPage } from '@/shared/render-page'
import { RootDocument } from './root-document'

test('no browser translates the page, which would take away the texts React holds on to', async () => {
  const html = await renderPage(<RootDocument>the console</RootDocument>)
  expect(html).toMatch(/^<html[^>]* translate="no"/)
  expect(html).toContain('<meta name="google" content="notranslate"/>')
})
