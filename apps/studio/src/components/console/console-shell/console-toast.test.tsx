import { describe, expect, test } from 'bun:test'
import { renderToStaticMarkup } from 'react-dom/server'
import { ConsoleToast } from './console-toast'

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
