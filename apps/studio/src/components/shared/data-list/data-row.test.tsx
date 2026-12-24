import { describe, expect, test } from 'bun:test'
import { renderToStaticMarkup } from 'react-dom/server'
import { DataRow } from './data-row'
import { DataRowText } from './data-row-parts'
import { ROW_DENSITY } from './lib'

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

  test('a row of columns finds the words it stacks', () => {
    const html = renderToStaticMarkup(
      <DataRow density="columns">
        <DataRowText title="checkout@4.12.1" description="checkout-api" />
      </DataRow>,
    )
    const slots = [...ROW_DENSITY.columns.matchAll(/data-\[slot=([\w-]+)\]/g)].map(
      ([, slot]) => slot,
    )
    expect(new Set(slots)).toEqual(new Set(['row-text', 'row-title', 'row-description']))
    for (const slot of slots) expect(html).toContain(`data-slot="${slot}"`)
  })
})
