import { expect, test } from 'bun:test'
import { Glob } from 'bun'

const CONSOLE = `${import.meta.dir}/../..`
const FIELD = /<(?:Input|AutocompleteInput|Textarea)\b[\s\S]*?\/>/g

test('a path, a URL and a number are typed in one size, on every form', async () => {
  const found: string[] = []
  for await (const path of new Glob('**/*.tsx').scan(CONSOLE)) {
    const fields = (await Bun.file(`${CONSOLE}/${path}`).text()).match(FIELD) ?? []
    if (fields.some((field) => field.includes('font-mono'))) found.push(path)
  }
  expect(found).toEqual([])
})
