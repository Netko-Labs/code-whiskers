import { describe, expect, test } from 'bun:test'
import { Button } from '@code-whiskers/ui/components/button'
import { renderToStaticMarkup } from 'react-dom/server'
import { DataRow } from './data-row'
import { DataRowText } from './data-row-parts'
import { ROW_CONTROL, ROW_DENSITY } from './lib'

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

  test('what a row opens is part of its item, under the button and not in it', () => {
    const html = renderToStaticMarkup(
      <DataRow render={<button type="button" aria-expanded />} detail={<p>Why</p>}>
        A finding
      </DataRow>,
    )
    expect(html.match(/role="listitem"/g)).toHaveLength(1)
    expect(html).toMatch(/A finding<\/button><p>Why<\/p><\/div>$/)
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

  test('a title reads in its own direction, whatever the row around it does', () => {
    const html = renderToStaticMarkup(<DataRowText title="שגיאה בתשלום" description="checkout" />)
    expect(html).toMatch(/<span dir="auto" data-slot="row-title"[^>]*>שגיאה/)
    expect(html).not.toMatch(/dir="auto"[^>]*data-slot="row-description"/)
  })

  test('in a narrow row a title is as wide as its words, never wider than the row', () => {
    const html = renderToStaticMarkup(<DataRowText title="שגיאה בתשלום" description="checkout" />)
    const [, title = ''] = html.match(/data-slot="row-title" class="([^"]*)"/) ?? []
    expect(title.split(' ')).toContain('@max-2xl/list:w-fit')
    expect(title.split(' ')).toContain('@max-2xl/list:max-w-full')
  })

  test('where a row folds, a line ends between two facts and not at a hyphen inside one', () => {
    const html = renderToStaticMarkup(
      <DataRowText title="TypeError" facts="New · 91 events · storefront-web" />,
    )
    expect(html).toMatch(/row-description" class="[^"]*@max-2xl\/list:whitespace-normal/)
    const facts = [...html.matchAll(/<span class="([^"]*)">([^<]*)<\/span> /g)]
    expect(facts.map(([, , fact]) => fact)).toEqual([
      'New\u00a0·',
      '91 events\u00a0·',
      'storefront-web',
    ])
    for (const [, classes] of facts) expect(classes).toContain('@max-2xl/list:inline-block')
  })

  test('a sentence among the facts goes on in the line of the one before it', () => {
    const why = 'when a project gets 50 errors in 5 minutes'
    const html = renderToStaticMarkup(
      <DataRowText title="Error rate" facts={`Alert firing · ${why} · acme-labs`} />,
    )
    const blocks = [...html.matchAll(/<span class="[^"]*inline-block[^"]*">([^<]*)<\/span>/g)]
    expect(blocks.map(([, fact]) => fact)).toEqual(['Alert firing\u00a0·', 'acme-labs'])
    expect(html).toContain(`<span>${why}\u00a0·</span> `)
  })

  test('a button over the row link takes the press while it waits, and the row stays shut', () => {
    const waiting = renderToStaticMarkup(
      <Button disabled className={ROW_CONTROL}>
        Sending…
      </Button>,
    )
    expect(waiting).toContain('data-disabled:pointer-events-auto')
    expect(waiting).not.toContain('data-disabled:pointer-events-none')
  })
})
