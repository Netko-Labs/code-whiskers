import { expect, test } from 'bun:test'
import { Glob } from 'bun'

const COMPONENTS = `${import.meta.dir}/../..`

/** The inbox folds a row to nothing when it is done with; an open finding is a card, not a line. */
const OWN_HEIGHT = [
  'console/triage/triage-list/triage-row.tsx',
  'console/code-review/shared/finding-ui/finding-card.tsx',
]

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
  const found: string[] = []
  for await (const path of new Glob('**/*.tsx').scan(COMPONENTS)) {
    const tags = openingTags(await Bun.file(`${COMPONENTS}/${path}`).text())
    if (tags.some((tag) => HEIGHT_OR_PADDING.test(tag))) found.push(path)
  }
  expect(found.filter((path) => !OWN_HEIGHT.includes(path))).toEqual([])
})

const HAS_ROOM = /density="(?:columns|auto)"/

test('columns of its own never squeeze the name of a row: its words stack first', async () => {
  const found: string[] = []
  for await (const path of new Glob('**/*-row.tsx').scan(COMPONENTS)) {
    const source = await Bun.file(`${COMPONENTS}/${path}`).text()
    if (!source.includes('COLUMN.')) continue
    if (openingTags(source).some((tag) => !HAS_ROOM.test(tag))) found.push(path)
  }
  expect(found).toEqual([])
})

/** Labels in the small muted type over a hairline: the look of `DataListHeader`, written out by hand. */
const OWN_LABELS =
  /(['"])(?=[^'"]*\bborder-border border-b\b)(?=[^'"]*\btext-2xs\b)(?=[^'"]*\btext-muted-foreground\b)[^'"]*\1/

/** An axis of times, not the names of columns. */
const AXIS = ['console/telemetry/trace-detail/waterfall/time-pane.tsx']

test('columns are named in one look, also over a table that draws its own rows', async () => {
  const found: string[] = []
  for await (const path of new Glob('**/*.tsx').scan(COMPONENTS)) {
    if (OWN_LABELS.test(await Bun.file(`${COMPONENTS}/${path}`).text())) found.push(path)
  }
  expect(found.filter((path) => !AXIS.includes(path))).toEqual([])
})
