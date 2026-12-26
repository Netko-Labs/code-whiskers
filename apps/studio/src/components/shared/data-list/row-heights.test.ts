import { expect, test } from 'bun:test'
import { pathsWhere } from '@/shared/read-sources'

const HEIGHT_OR_PADDING = /(?<![\w-])(?:min-h|h|p|py|pt|pb)-[\w./[\]-]+/

/** From `<DataRow` to the `>` that ends it, whatever its attributes hold. */
function openingTags(source: string): string[] {
  return [...source.matchAll(/<DataRow\b/g)].map(({ index }) => {
    let depth = 0
    for (let end = index; end < source.length; end++) {
      if (source[end] === '{') depth++
      if (source[end] === '}') depth--
      if (source[end] === '>' && source[end - 1] !== '=' && depth === 0) {
        return source.slice(index, end)
      }
    }
    return source.slice(index)
  })
}

test('a row is as tall as the list makes it, on every page', async () => {
  const found = await pathsWhere('components', (text) =>
    openingTags(text).some((tag) => HEIGHT_OR_PADDING.test(tag)),
  )
  expect(found).toEqual([])
})

const FOLDED_HEIGHT = /@max-\w+\/list:\[contain-intrinsic-size:auto_\d+px\]/

test('a line that is not drawn while out of sight holds its height, folded too', async () => {
  const undrawn = await pathsWhere('components', (text) => text.includes('[content-visibility:'))
  expect(undrawn).not.toEqual([])
  expect(await pathsWhere('components', (text) => FOLDED_HEIGHT.test(text))).toEqual(undrawn)
})

const HAS_ROOM = /density="(?:columns|auto)"/

test('columns of its own never squeeze the name of a row: its words stack first', async () => {
  const found = await pathsWhere(
    'components',
    (text) => text.includes('COLUMN.') && openingTags(text).some((tag) => !HAS_ROOM.test(tag)),
    { files: '**/*-row.tsx' },
  )
  expect(found).toEqual([])
})

/** Labels in the small muted type over a hairline: the look of `DataListHeader`, written out by hand. */
const OWN_LABELS =
  /(['"])(?=[^'"]*\bborder-border border-b\b)(?=[^'"]*\btext-2xs\b)(?=[^'"]*\btext-muted-foreground\b)[^'"]*\1/

/** An axis of times, not the names of columns, and that one look. */
const LABELS = [
  'console/telemetry/trace-detail/waterfall/time-pane.tsx',
  'shared/data-list/lib/values.ts',
]

test('columns are named in one look, also over a table that draws its own rows', async () => {
  expect(await pathsWhere('components', (text) => OWN_LABELS.test(text))).toEqual(LABELS)
})
