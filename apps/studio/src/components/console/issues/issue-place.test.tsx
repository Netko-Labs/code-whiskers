import { expect, test } from 'bun:test'
import { renderToStaticMarkup } from 'react-dom/server'
import { IssuePlace } from './issue-place'

const place = (note: string | null) =>
  renderToStaticMarkup(
    <IssuePlace culprit="src/pay.ts:charge" project="checkout-api" note={note} />,
  )
const LEAVES = '@max-2xl/list:hidden"><span title="src/pay.ts:charge"'

test('in a narrow row where it was raised makes room for what the row says of its state', () => {
  expect(place('back from the archive 3h ago')).toContain(LEAVES)
  expect(place('back from the archive 3h ago').replace(/<[^>]*>/g, '')).toBe(
    'src/pay.ts:charge·checkout-api·back from the archive 3h ago',
  )
  expect(place(null)).not.toContain(LEAVES)
})
