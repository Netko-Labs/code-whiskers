import { expect, mock, test } from 'bun:test'
import goneSenders from './plugins/gone-senders'

const print = console.error

test('a sender that went away is not printed, and whatever else goes wrong still is', () => {
  const printed = mock()
  console.error = printed
  try {
    goneSenders({} as Parameters<typeof goneSenders>[0])
    const gone = new DOMException('The connection was closed.', 'AbortError')
    const [left, broken] = [
      new Error(gone.message, { cause: gone }),
      new Error('broken', { cause: new TypeError('no such thing') }),
    ]
    for (const error of [left, broken]) console.error(error)
    console.error('[unhandledRejection]', broken)
    expect(printed.mock.calls).toEqual([[broken], ['[unhandledRejection]', broken]])
  } finally {
    console.error = print
  }
})
