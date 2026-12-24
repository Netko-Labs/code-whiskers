import { expect, test } from 'bun:test'
import { Glob } from 'bun'

const COMPONENTS = new URL('../../', import.meta.url).pathname
const META = /<DataRowMeta\b[^>]*>([\s\S]*?)<\/DataRowMeta>/g
const PHRASE = /\b(countOf|nounFor|formatAgo)\(/

test('words at the end of a row are a note: only a value alone is set in mono', async () => {
  const phrases: string[] = []
  for await (const path of new Glob('**/*.tsx').scan(COMPONENTS)) {
    const source = await Bun.file(`${COMPONENTS}${path}`).text()
    for (const [, inside = ''] of source.matchAll(META)) {
      if (PHRASE.test(inside)) phrases.push(path)
    }
  }
  expect(phrases).toEqual([])
})
