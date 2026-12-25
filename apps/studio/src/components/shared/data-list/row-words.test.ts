import { expect, test } from 'bun:test'
import { pathsWhere } from '@/shared/read-sources'

const META = /<DataRowMeta\b[^>]*>([\s\S]*?)<\/DataRowMeta>/g
const PHRASE = /\b(countOf|nounFor|formatAgo)\(/

test('words at the end of a row are a note: only a value alone is set in mono', async () => {
  const phrases = await pathsWhere('components', (text) =>
    [...text.matchAll(META)].some(([, inside = '']) => PHRASE.test(inside)),
  )
  expect(phrases).toEqual([])
})
