import { expect, test } from 'bun:test'
import { pathsWhere } from '@/shared/read-sources'

const FIELD = /<(?:Input|AutocompleteInput|Textarea)\b[\s\S]*?\/>/g

test('a path, a URL and a number are typed in one size, on every form', async () => {
  const found = await pathsWhere('components/console', (text) =>
    (text.match(FIELD) ?? []).some((field) => field.includes('font-mono')),
  )
  expect(found).toEqual([])
})
