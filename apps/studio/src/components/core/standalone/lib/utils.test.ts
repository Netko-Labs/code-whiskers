import { expect, test } from 'bun:test'
import { tabNameOf } from './utils'

test('a page outside the console names its tab, and the product once', () => {
  expect(tabNameOf('Page not found')).toBe('Page not found · CodeWhiskers')
  expect(tabNameOf('CodeWhiskers stopped')).toBe('CodeWhiskers stopped')
})
