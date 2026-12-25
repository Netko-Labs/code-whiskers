import { expect, test } from 'bun:test'
import { pathsWhere } from '@/shared/read-sources'

/** Drawn only once there is something to say, or hidden until then. */
const LATE = /(?:&&|\?|:)\s*\(?\s*<\w+\s[^>]*role="status"|role="status"[^>]*\bempty:hidden\b/

test('a region a screen reader listens to is there before its words, or it skips them', async () => {
  expect(await pathsWhere('components', (text) => LATE.test(text), { files: '**/*.tsx' })).toEqual(
    [],
  )
})

test('that nothing matches is said below a list of commands, which holds options alone', async () => {
  const wrong = await pathsWhere('components', (text) => {
    const list = text.match(/<CommandList\b[\s\S]*<\/CommandList>/)?.[0] ?? ''
    const isHeard = /<div role="status">(?:(?!<\/div>)[\s\S])*<CommandEmpty/.test(text)
    const isAmongOptions = /<CommandEmpty|role="status"/.test(list)
    return text.includes('<CommandEmpty') && (!isHeard || isAmongOptions)
  })
  expect(wrong).toEqual([])
})
