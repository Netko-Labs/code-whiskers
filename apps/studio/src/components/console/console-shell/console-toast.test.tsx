import { afterEach, describe, expect, test } from 'bun:test'
import { renderToStaticMarkup } from 'react-dom/server'
import { pathsWhere } from '@/shared/read-sources'
import { useConsoleStore } from '../use-console-store'
import { ConsoleToast } from './console-toast'
import { useUndo } from './lib'
import { ToastPane } from './toast-pane'

afterEach(() => useConsoleStore.getState().clearToast())

/** The pane as the store hands it over. */
function paneAfter(say: () => void) {
  say()
  const { toast } = useConsoleStore.getState()
  return toast ? renderToStaticMarkup(<ToastPane toast={toast} />) : ''
}

function wordsAfterUndo(onUndo: () => void) {
  let undo = () => {}
  function Undo() {
    undo = useUndo(onUndo)
    return null
  }
  renderToStaticMarkup(<Undo />)
  undo()
  return useConsoleStore.getState().toast?.message
}

describe('ConsoleToast', () => {
  test('the region a screen reader listens to is there before the first toast', () => {
    expect(renderToStaticMarkup(<ConsoleToast />)).toStartWith('<div role="status"')
  })

  // An open dialog hides everything around it that has no `aria-live`, whatever its role says.
  test('what went wrong is heard, and not blurred, while the dialog that caused it is open', () => {
    const region = renderToStaticMarkup(<ConsoleToast />)
    expect(region).toContain('aria-live="polite"')
    expect(region).toContain('z-60')
  })
})

test('a toast stands over the bar for picked issues, which it knows by its mark', async () => {
  expect(renderToStaticMarkup(<ConsoleToast />)).toContain('main:has([data-bulk-bar])')
  const isMarked = (text: string) => text.includes('data-bulk-bar=""')
  expect(await pathsWhere('components/console', isMarked)).toHaveLength(1)
})

describe('what a toast says about its news', () => {
  const { flash, flashFailure } = useConsoleStore.getState()

  test('a change that did not happen does not look like one that did', () => {
    expect(paneAfter(() => flash('Limits saved'))).not.toContain('<svg')
    expect(paneAfter(() => flashFailure('Not saved: the server did not answer.'))).toContain('<svg')
  })

  test('the same words about the next item are said again', () => {
    const idAfter = (say: () => void) => {
      say()
      return useConsoleStore.getState().toast?.id
    }
    expect(idAfter(() => flash('Done'))).not.toBe(idAfter(() => flash('Done')))
  })

  test('what was taken back is said, because what it brings back may be on another page', () => {
    expect(wordsAfterUndo(() => {})).toBe('Undone')
    expect(wordsAfterUndo(() => flash('The finding is open again'))).toBe(
      'The finding is open again',
    )
  })

  test('only what can be taken back offers it', () => {
    expect(paneAfter(() => flash('Done', () => {}))).toContain('Undo')
    expect(paneAfter(() => flash('Limits saved'))).not.toContain('Undo')
  })
})

test('whoever has a reason why something failed says it as a failure', async () => {
  const saysItPlainly = /\b(flash|say)\([^()]*(\bfailureReason\b|[fF]ailure|error)/
  expect(await pathsWhere('components/console', (text) => saysItPlainly.test(text))).toEqual([])
})
