import { expect, test } from 'bun:test'
import { proseOf, renderPage } from '@/shared/render-page'
import type { FeedEntry as Entry } from '../lib'
import { FeedEntry } from './feed-entry'

const ENTRY: Entry = {
  id: 'review:1',
  at: new Date(),
  person: null,
  verb: 'Approved',
  reference: '#7',
  place: 'ledger',
  subject: 'שגיאה בטעינת העמוד',
  ring: null,
  link: null,
}

const render = (patch: Partial<Entry> = {}) =>
  renderPage(<FeedEntry entry={{ ...ENTRY, ...patch }} isFresh={false} />)

test('a title that runs right to left is cut at its own end, beside its repository', async () => {
  const html = await render()
  expect(html).toMatch(/<span dir="auto" class="[^"]*truncate[^"]*">שגיאה בטעינת העמוד</)
  expect(proseOf(html)).toContain('Approved #7 ledger · שגיאה בטעינת העמוד')
  expect(proseOf(await render({ place: null }))).toContain('Approved #7 שגיאה בטעינת העמוד')
})

/** `dir="auto"` goes by the first letter it finds, and looks past a `bdi`. */
test('a name that runs right to left does not turn the sentence around', async () => {
  const html = await render({ person: { name: 'מינה', image: null }, verb: 'commented on' })
  expect(html).toMatch(/<span dir="auto" data-slot="row-title"[^>]*><bdi[^>]*>מינה<\/bdi> <span/)
  expect(proseOf(html)).toContain('מינה commented on #7')
})

test('a long name is cut, and what the person did stays', async () => {
  const name = 'Wilhelmina Featherstonehaugh-Cholmondeley '.repeat(3)
  const html = await render({ person: { name, image: null }, verb: 'commented on' })
  expect(html).toMatch(/<bdi class="[^"]*max-w-48 truncate[^"]*">Wilhelmina/)
})
