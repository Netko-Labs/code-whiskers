import { afterEach, describe, expect, test } from 'bun:test'
import { Glob } from 'bun'
import { renderToStaticMarkup } from 'react-dom/server'
import { useConsoleStore } from '../use-console-store'
import { ConsoleToast } from './console-toast'
import { ToastPane } from './toast-pane'

afterEach(() => useConsoleStore.getState().clearToast())

/** The pane as the store hands it over. */
function paneAfter(say: () => void) {
  say()
  const { toast } = useConsoleStore.getState()
  return toast ? renderToStaticMarkup(<ToastPane toast={toast} />) : ''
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

describe('what a toast says about its news', () => {
  const { flash, flashFailure } = useConsoleStore.getState()

  test('a change that did not happen does not look like one that did', () => {
    expect(paneAfter(() => flash('Limits saved'))).not.toContain('<svg')
    expect(paneAfter(() => flashFailure('Not saved: the server did not answer.'))).toContain('<svg')
  })

  test('only what can be taken back offers it', () => {
    expect(paneAfter(() => flash('Done', () => {}))).toContain('Undo')
    expect(paneAfter(() => flash('Limits saved'))).not.toContain('Undo')
  })
})

test('whoever has a reason why something failed says it as a failure', async () => {
  const console = `${import.meta.dir}/..`
  const plain: string[] = []
  for await (const path of new Glob('**/*.{ts,tsx}').scan(console)) {
    if (path.includes('.test.')) continue
    const source = await Bun.file(`${console}/${path}`).text()
    if (/\b(flash|say)\([^()]*(\bfailureReason\b|[fF]ailure|error)/.test(source)) plain.push(path)
  }
  expect(plain).toEqual([])
})
