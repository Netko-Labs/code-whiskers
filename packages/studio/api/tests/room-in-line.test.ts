import { expect, test } from 'bun:test'
import { inTurn } from '../src/shared/in-turn'
import type { LineName } from '../src/shared/types'

const SENDERS = 3_000
const LINES: LineName[] = ['github', 'machines']

test.each(LINES)('3,000 senders at once all find room in the line of %s', async (line) => {
  const over = Promise.withResolvers<'taken'>()
  const { signal } = new AbortController()
  const all = Array.from({ length: SENDERS }, () =>
    inTurn(line, 1_000, signal, () => over.promise).catch(() => 'refused'),
  )
  over.resolve('taken')
  expect((await Promise.all(all)).filter((answer) => answer === 'taken')).toHaveLength(SENDERS)
})
