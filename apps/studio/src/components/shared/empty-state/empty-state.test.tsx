import { describe, expect, test } from 'bun:test'
import type { ReactNode } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { EmptyState } from './empty-state'
import { ErrorState } from './error-state'
import { ErrorDescription } from './lib'
import { LoadNote } from './load-note'
import { NoMatches } from './no-matches'

const wordsOf = (html: string) =>
  html
    .replace(/<[^>]*>/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()

const headingsOf = (html: string) => html.match(/<h\d/g)

describe('EmptyState', () => {
  test('a screen reader hears what is empty and what to do, not which mouse is drawn', () => {
    const html = renderToStaticMarkup(
      <EmptyState title="No errors yet" expression="sleeping" action={<a href="/x">Send one</a>} />,
    )
    expect(wordsOf(html)).toBe('No errors yet Send one')
    expect(html).not.toMatch(/aria-label|role="img"/)
  })

  test('standing in for a record, it carries the heading of the page', () => {
    const gone = <EmptyState isPageTitle title="Project not found" />
    const failed = <ErrorState isPageTitle title="The project did not load" />
    expect(headingsOf(renderToStaticMarkup(gone))).toEqual(['<h1'])
    expect(headingsOf(renderToStaticMarkup(failed))).toEqual(['<h1'])
  })

  test('inside a page that has its heading, it stays below it', () => {
    expect(headingsOf(renderToStaticMarkup(<EmptyState title="No releases yet" />))).toEqual([
      '<h2',
    ])
    expect(headingsOf(renderToStaticMarkup(<ErrorState title="Releases did not load" />))).toEqual([
      '<h2',
    ])
  })
})

describe('ErrorState', () => {
  const failed = (description?: string) =>
    renderToStaticMarkup(
      <ErrorDescription value="Whiskers is not answering.">
        <ErrorState title="Traces did not load" description={description} />
      </ErrorDescription>,
    )

  test('the frame says why, unless the page knows better', () => {
    expect(wordsOf(failed())).toBe('Traces did not load Whiskers is not answering.')
    expect(wordsOf(failed('The rest did.'))).toBe('Traces did not load The rest did.')
  })

  test('a page that gives the frame’s reason keeps the frame from saying it again', () => {
    expect(failed()).toContain('<span data-says-why="">Whiskers is not answering.</span>')
    expect(failed('The rest did.')).not.toContain('data-says-why')
  })
})

describe('NoMatches', () => {
  const buttonsOf = (elsewhere: ReactNode) =>
    renderToStaticMarkup(
      <NoMatches noun="issue" query="tax" onClear={() => {}} action={elsewhere} />,
    ).match(/(?<=<button[^>]*>)[^<]+/g)

  test('there is always a way back to the whole list, after the way to a match', () => {
    expect(buttonsOf(false)).toEqual(['Clear search'])
    expect(buttonsOf(<button type="button">Look in every status</button>)).toEqual([
      'Look in every status',
      'Clear search',
    ])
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
