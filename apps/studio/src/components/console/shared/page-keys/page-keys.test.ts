import { expect, test } from 'bun:test'
import { Glob } from 'bun'

const CONSOLE = `${import.meta.dir}/../..`

/** The shell acts on a jump, `usePageKeydown` stands down for one. */
const READS_THE_DOCUMENT = /^(console-shell|shared\/page-keys)\//

test('a page leaves the keys of a jump alone: it asks for its own through usePageKeydown', async () => {
  const found: string[] = []
  for await (const path of new Glob('**/*.{ts,tsx}').scan(CONSOLE)) {
    if (READS_THE_DOCUMENT.test(path)) continue
    if ((await Bun.file(`${CONSOLE}/${path}`).text()).includes('useDocumentKeydown')) {
      found.push(path)
    }
  }
  expect(found).toEqual([])
})
