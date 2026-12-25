import { expect, test } from 'bun:test'
import { useState } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { useIsRevealed } from './use-is-revealed'
import { useLastKnown } from './use-last-known'

type Heard = { problem: string; isKnown: boolean }

/** Goes through the looks while rendering, as a part that asks again on mount makes it do. */
function useLooks<Look>(looks: Look[], first: Look): Look {
  const [look, setLook] = useState(0)
  if (look < looks.length - 1) setLook(look + 1)
  return looks[look] ?? first
}

function Page({ waits }: { waits: boolean[] }) {
  return useIsRevealed(useLooks(waits, true)) ? 'page' : 'skeleton'
}

const ASKED: Heard = { problem: 'nothing', isKnown: false }
const SILENT: Heard = { problem: 'silent', isKnown: true }

function Problem({ heard }: { heard: Heard[] }) {
  const { problem, isKnown } = useLooks(heard, ASKED)
  return useLastKnown(problem, isKnown)
}

test('a page that came in stays while its parts ask again for what it waited for', () => {
  const lastOf = (...waits: boolean[]) => renderToStaticMarkup(<Page waits={waits} />)
  expect(lastOf(true)).toBe('skeleton')
  expect(lastOf(true, false)).toBe('page')
  expect(lastOf(true, false, true)).toBe('page')
  expect(lastOf(false, true)).toBe('page')
})

test('what was known stands until the next answer, and half an answer until the first', () => {
  const lastOf = (...heard: Heard[]) => renderToStaticMarkup(<Problem heard={heard} />)
  expect(lastOf(ASKED)).toBe('nothing')
  expect(lastOf(ASKED, { problem: 'half', isKnown: false })).toBe('half')
  expect(lastOf(ASKED, SILENT, ASKED)).toBe('silent')
  expect(lastOf(SILENT, ASKED, { problem: 'nothing', isKnown: true })).toBe('nothing')
})
