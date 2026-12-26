import { expect, test } from 'bun:test'
import type { ReactNode } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { FilePath, PathText } from '.'
import { LINK_LINE } from './lib'

/** The words, with a bar where a line may end: before each box. */
const foldsOf = (path: ReactNode) =>
  renderToStaticMarkup(path)
    .replaceAll(/<[^>]*\binline-block\b[^>]*>/g, '|')
    .replaceAll(/<[^>]+>/g, '')

test('a whole path ends a line after a folder, never at the hyphen of a name', () => {
  expect(foldsOf(<FilePath file="src/pay-ments/create-order.ts" line={12} isWhole />)).toBe(
    '|src/|pay-ments/|create-order.ts:12',
  )
  expect(foldsOf(<PathText path="packages/check-out/**" />)).toBe('|packages/|check-out/|**')
})

test('one that gives folders up is a single line', () => {
  expect(foldsOf(<FilePath file="src/pay-ments/create-order.ts" />)).toBe(
    'src/pay-ments/create-order.ts',
  )
})

test('the underline of a link reaches every box of a path', () => {
  const html = renderToStaticMarkup(<FilePath file="src/orders/create-order.ts" isWhole />)
  const position = '<span class="text-muted-foreground">'
  const bare = (html.match(/<span[^>]*>/g) ?? []).filter((tag) => !tag.includes(LINK_LINE))
  expect(bare).toEqual([position])
})
