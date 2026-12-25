import { describe, expect, test } from 'bun:test'
import type { ReactNode } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { proseOf } from '@/shared/render-page'
import { EmptyState } from './empty-state'
import { ErrorState } from './error-state'
import { ErrorDescription, type ErrorReason } from './lib'
import { LoadNote } from './load-note'
import { NoMatches } from './no-matches'

const SILENT = { text: 'Whiskers is not answering.', canRetry: true, isRetrying: false }
const REFUSED = { text: 'At most 1000 projects at once.', canRetry: false, isRetrying: false }

const inFrame = (reason: ErrorReason, failure: ReactNode) =>
  renderToStaticMarkup(<ErrorDescription value={reason}>{failure}</ErrorDescription>)

const headingsOf = (html: string) => html.match(/<h\d/g)

describe('EmptyState', () => {
  test('a screen reader hears what is empty and what to do, not which mouse is drawn', () => {
    const html = renderToStaticMarkup(
      <EmptyState title="No errors yet" expression="sleeping" action={<a href="/x">Send one</a>} />,
    )
    expect(proseOf(html)).toBe('No errors yet Send one')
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
    inFrame(SILENT, <ErrorState title="Traces did not load" description={description} />)

  test('the frame says why, unless the page knows better', () => {
    expect(proseOf(failed())).toBe('Traces did not load Whiskers is not answering.')
    expect(proseOf(failed('The rest did.'))).toBe('Traces did not load The rest did.')
  })

  test('a page that gives the frame’s reason keeps the frame from saying it again', () => {
    expect(failed()).toContain('<span data-says-why="">Whiskers is not answering.</span>')
    expect(failed('The rest did.')).not.toContain('data-says-why')
  })
})

describe('a question that was refused', () => {
  const read = (failure: ReactNode) => proseOf(inFrame(REFUSED, failure))
  const retry = () => {}

  test('is not offered to be asked again: the reason stands where the button was', () => {
    expect(read(<ErrorState title="Traces did not load" onRetry={retry} />)).toBe(
      'Traces did not load At most 1000 projects at once.',
    )
    expect(read(<LoadNote onRetry={retry}>The chart did not load.</LoadNote>)).toBe(
      'The chart did not load. At most 1000 projects at once.',
    )
  })

  test('takes nothing from a page that knows better what happened, or a note without a way back', () => {
    const broke = <ErrorState title="This page broke" description="Not drawn." onRetry={retry} />
    expect(read(broke)).toBe('This page broke Not drawn. Try again')
    expect(read(<LoadNote>The next issues did not load.</LoadNote>)).toBe(
      'The next issues did not load.',
    )
  })
})

describe('what failed is asked again', () => {
  const again = { ...SILENT, isRetrying: true }
  const retry = () => {}

  test('the message stands, and the way to ask says that it is under way', () => {
    const page = inFrame(again, <ErrorState title="Traces did not load" onRetry={retry} />)
    expect(proseOf(page)).toBe('Traces did not load Whiskers is not answering. Trying…')
    expect(page).toMatch(/<button[^>]*aria-disabled="true"/)
    const part = inFrame(again, <LoadNote onRetry={retry}>The chart did not load.</LoadNote>)
    expect(proseOf(part)).toBe('The chart did not load. Trying…')
  })

  test('the ring turns only where asking again is offered', () => {
    const ringOf = (note: ReactNode) => inFrame(again, note).match(/text-status-(\w+)|animate-\w+/g)
    const asked = ringOf(<LoadNote onRetry={retry}>The chart did not load.</LoadNote>)
    expect(asked).toEqual(ringOf(<LoadNote isPending>Still loading.</LoadNote>))
    expect(ringOf(<LoadNote>The next issues did not load.</LoadNote>)).not.toEqual(asked)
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

  test('the region that says it to whoever is still typing is there before its words', () => {
    const none = renderToStaticMarkup(<NoMatches noun="issue" query="tax" onClear={() => {}} />)
    expect(none).toEndWith('<span role="status" class="sr-only"></span>')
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
