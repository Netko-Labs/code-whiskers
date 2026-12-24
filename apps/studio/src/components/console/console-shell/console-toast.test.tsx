import { describe, expect, test } from 'bun:test'
import { renderToStaticMarkup } from 'react-dom/server'
import { ConsoleToast } from './console-toast'

describe('ConsoleToast', () => {
  test('the region a screen reader listens to is there before the first toast', () => {
    expect(renderToStaticMarkup(<ConsoleToast />)).toStartWith('<div role="status"')
  })
})
