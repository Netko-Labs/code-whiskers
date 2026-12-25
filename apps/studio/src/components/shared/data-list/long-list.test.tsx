import { expect, test } from 'bun:test'
import { renderToStaticMarkup } from 'react-dom/server'
import { DataGroupHeader } from './data-list-headers'
import { DataRow } from './data-row'
import { LongList } from './long-list'

const named = (kind: string, count: number) => ({
  kind,
  notes: Array.from({ length: count }, (_, at) => `${kind} ${at + 1}`),
})

const list = (...groups: ReturnType<typeof named>[]) =>
  renderToStaticMarkup(
    <LongList
      label="Notes"
      noun="note"
      groups={groups}
      rowsOf={({ notes }) => notes}
      footer="A review reads these."
    >
      {({ kind, notes }, rows) => (
        <section key={kind}>
          <DataGroupHeader label={kind} count={notes.length} />
          {rows.map((note) => (
            <DataRow key={note}>{note}</DataRow>
          ))}
        </section>
      )}
    </LongList>,
  )

const rowsOf = (html: string) => html.match(/data-slot="data-row"/g)?.length ?? 0

test('a list of thousands is drawn a stretch at a time, and says how much of it is there', () => {
  const html = list(named('Rules', 200), named('Lessons', 4612), named('Context', 30))
  expect(rowsOf(html)).toBe(250)
  expect(html).toContain('250 of 4,842 notes')
  expect(html).toContain('Load more')
  expect(html).not.toContain('A review reads these.')
})

test('a band counts all it holds, and comes once one of its rows does', () => {
  const html = list(named('Rules', 200), named('Lessons', 4612), named('Context', 30))
  expect(html).toContain('>4,612<')
  expect(html).toContain('Lessons 50<')
  expect(html).not.toContain('Lessons 51<')
  expect(html).not.toContain('Context')
})

test('one that fits is whole, and ends with what there is to know of it', () => {
  const html = list(named('Rules', 200), named('Context', 50))
  expect(rowsOf(html)).toBe(250)
  expect(html).toContain('A review reads these.')
  expect(html).not.toContain('<button')
})
