import { describe, expect, test } from 'bun:test'
import { renderToStaticMarkup } from 'react-dom/server'
import { DataRow } from './data-row'

describe('DataRow', () => {
  test('a control sits beside the row link, never inside it', () => {
    const html = renderToStaticMarkup(
      <DataRow
        control={<input type="checkbox" aria-label="Select" />}
        render={<a href="/console/issues/1" />}
      >
        TypeError
      </DataRow>,
    )
    const link = html.slice(html.indexOf('<a '), html.indexOf('</a>'))
    expect(html).toContain('type="checkbox"')
    expect(link).toContain('TypeError')
    expect(link).not.toContain('checkbox')
  })
})
