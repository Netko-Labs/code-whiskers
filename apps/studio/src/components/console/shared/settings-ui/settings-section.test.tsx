import { expect, test } from 'bun:test'
import { renderToStaticMarkup } from 'react-dom/server'
import { SettingsGroup } from './settings-section'

test('of two fields called Model, a screen reader says which group each is in', () => {
  const html = renderToStaticMarkup(<SettingsGroup title="Mentions and fixes">Model</SettingsGroup>)
  expect(html).toMatch(/^<div role="group" aria-labelledby="([^"]+)".*<h3 id="\1"/)
})
