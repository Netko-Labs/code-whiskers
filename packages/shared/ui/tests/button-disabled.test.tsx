import { expect, test } from 'bun:test'
import { renderToStaticMarkup } from 'react-dom/server'
import { Button } from '../src/components/button'

test('a button that turns itself off while it waits keeps the focus, and says it is off', () => {
  const waiting = renderToStaticMarkup(<Button disabled>Save</Button>)
  expect(waiting).toContain('aria-disabled="true"')
  expect(waiting).toContain('data-disabled')
  expect(waiting).not.toMatch(/\sdisabled=/)
})
