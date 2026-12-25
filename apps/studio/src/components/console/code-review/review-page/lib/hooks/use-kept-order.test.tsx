import { expect, test } from 'bun:test'
import { useState } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import type { FileGroup } from '../../../shared/review-model'
import { useKeptOrder } from './use-kept-order'

const file = (name: string): FileGroup => ({ file: name, findings: [], worst: 'high' })

/** What the first look lists, then what is left after a decision. */
function Files({ looks }: { looks: FileGroup[][] }) {
  const [look, setLook] = useState(0)
  const files = useKeptOrder(looks[look] ?? [])
  if (look < looks.length - 1) setLook(look + 1)
  return files.map(({ file: name }) => name).join(' ')
}

const lastOf = (...looks: string[][]) =>
  renderToStaticMarkup(<Files looks={looks.map((names) => names.map(file))} />)

test('a decision about one file leaves the others where they stood', () => {
  expect(lastOf(['relay.ts', 'enqueue.ts', 'invoice.ts'])).toBe('relay.ts enqueue.ts invoice.ts')
  expect(lastOf(['relay.ts', 'enqueue.ts', 'invoice.ts'], ['enqueue.ts', 'relay.ts'])).toBe(
    'relay.ts enqueue.ts',
  )
})

test('a file brought back that the first look did not have comes last', () => {
  expect(lastOf(['relay.ts'], ['cart.ts', 'relay.ts'])).toBe('relay.ts cart.ts')
})

test('files brought back to a list that began empty keep the order they came in', () => {
  expect(lastOf([], ['relay.ts'], ['cart.ts', 'relay.ts'], ['cart.ts', 'relay.ts'])).toBe(
    'relay.ts cart.ts',
  )
  expect(lastOf([], ['cart.ts', 'relay.ts'], ['relay.ts', 'cart.ts'])).toBe('cart.ts relay.ts')
})
