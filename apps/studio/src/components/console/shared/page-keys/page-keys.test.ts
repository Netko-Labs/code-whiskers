import { expect, test } from 'bun:test'
import { pathsWhere } from '@/shared/read-sources'

/** The shell acts on a jump, `usePageKeydown` stands down for one. */
const READS_THE_DOCUMENT = /^(console-shell|shared\/page-keys)\//

test('a page leaves the keys of a jump alone: it asks for its own through usePageKeydown', async () => {
  const found = await pathsWhere('components/console', (text) =>
    text.includes('useDocumentKeydown'),
  )
  expect(found).not.toEqual([])
  expect(found.filter((path) => !READS_THE_DOCUMENT.test(path))).toEqual([])
})
