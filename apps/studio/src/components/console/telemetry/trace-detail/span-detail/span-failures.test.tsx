import { expect, test } from 'bun:test'
import { renderPage } from '@/shared/render-page'
import { SpanFailures } from './span-failures'

const read = async (failure: { type?: string; message?: string }) =>
  (await renderPage(<SpanFailures failures={[failure]} />)).replace(/<[^>]+>/g, '')

test('an exception reads as it does in the issue it became', async () => {
  expect(await read({ type: 'TypeError', message: 'price is undefined' })).toBe(
    'TypeError: price is undefined',
  )
})

test('a type or a message alone stands without a colon', async () => {
  expect(await read({ type: 'TypeError' })).toBe('TypeError')
  expect(await read({ message: 'handler threw' })).toBe('handler threw')
})
