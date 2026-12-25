import { expect, test } from 'bun:test'
import { QueryClient, QueryObserver } from '@tanstack/react-query'
import { useState } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { ResponseError } from '@/integrations/observability'
import type { ReadFailure } from '../types'
import { useIsGone } from './use-is-gone'

const NOT_THERE = new ResponseError('no such project', 404)
const NO_ANSWER = new ResponseError('whiskers responded 502', 502)
const NEVER_ASKED: ReadFailure = { error: null, errorUpdatedAt: 0, dataUpdatedAt: 0 }

function Page({ looks }: { looks: ReadFailure[] }) {
  const [look, setLook] = useState(0)
  if (look < looks.length - 1) setLook(look + 1)
  return useIsGone(looks[look] ?? NEVER_ASKED) ? 'gone' : 'not gone'
}

/** What a page says that saw these states of what it reads, one after the other. */
const lastOf = (...looks: ReadFailure[]) => renderToStaticMarkup(<Page looks={looks} />)

test('a thing that is gone stays gone while it is asked for again, until it is there', async () => {
  const answers = [NOT_THERE, 'a project']
  const read = new QueryObserver(new QueryClient(), {
    queryKey: ['project'],
    retry: false,
    queryFn: async () => {
      const answer = answers.shift()
      if (answer instanceof Error) throw answer
      return answer
    },
  })
  read.subscribe(() => {})
  const first = read.getCurrentResult()
  await Bun.sleep(1)
  const refused = read.getCurrentResult()
  const again = read.refetch()
  const asked = read.getCurrentResult()
  await again
  const found = read.getCurrentResult()

  expect([first.status, refused.status, asked.status, found.status]).toEqual([
    'pending',
    'error',
    'pending',
    'success',
  ])
  expect(lastOf(first)).toBe('not gone')
  expect(lastOf(first, refused)).toBe('gone')
  expect(lastOf(first, refused, asked)).toBe('gone')
  expect(lastOf(first, refused, asked, found)).toBe('not gone')
})

test('only the read that was refused says so, and only as long as it hears nothing else', () => {
  const refused = { error: NOT_THERE, errorUpdatedAt: 5, dataUpdatedAt: 0 }
  const silent = { error: NO_ANSWER, errorUpdatedAt: 7, dataUpdatedAt: 0 }
  const askedAfter = (errorUpdatedAt: number) => ({ ...NEVER_ASKED, errorUpdatedAt })
  expect(lastOf(refused, silent)).toBe('not gone')
  expect(lastOf(refused, silent, askedAfter(7))).toBe('not gone')
  expect(lastOf(refused, NEVER_ASKED)).toBe('not gone')
  expect(lastOf(refused, askedAfter(3))).toBe('not gone')
  expect(lastOf(refused, askedAfter(5))).toBe('gone')
})
