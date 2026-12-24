import { describe, expect, test } from 'bun:test'
import { renderToStaticMarkup } from 'react-dom/server'
import { EmptyState } from './empty-state'
import { LoadNote } from './load-note'

const wordsOf = (html: string) =>
  html
    .replace(/<[^>]*>/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()

describe('EmptyState', () => {
  test('a screen reader hears what is empty and what to do, not which mouse is drawn', () => {
    const html = renderToStaticMarkup(
      <EmptyState title="No errors yet" expression="sleeping" action={<a href="/x">Send one</a>} />,
    )
    expect(wordsOf(html)).toBe('No errors yet Send one')
    expect(html).not.toMatch(/aria-label|role="img"/)
  })
})

describe('LoadNote', () => {
  test('offers to try again only where something can', () => {
    const failed = renderToStaticMarkup(<LoadNote onRetry={() => {}}>Did not load.</LoadNote>)
    const pending = renderToStaticMarkup(<LoadNote isPending>Still loading.</LoadNote>)
    expect(failed).toContain('<button type="button"')
    expect(pending).not.toContain('<button')
  })
})
