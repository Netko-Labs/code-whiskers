import { expect, test } from 'bun:test'
import { renderToStaticMarkup } from 'react-dom/server'
import type { SegmentedProps } from './lib'
import { Segmented } from './segmented'

const OPTIONS = [
  { value: 5, label: '5 min' },
  { value: 60, label: '1 hour', count: '12' },
]

const radiosOf = (props: Partial<SegmentedProps<number>>) =>
  renderToStaticMarkup(
    <Segmented label="Every" options={OPTIONS} value={5} onValueChange={() => {}} {...props} />,
  ).match(/<button[^>]*>/g) ?? []

test('Tab stops once, on the choice that is made', () => {
  const [first, second] = radiosOf({ value: 60 })
  expect(first).toContain('aria-checked="false" tabindex="-1"')
  expect(second).toContain('aria-checked="true" tabindex="0"')
})

test.each([undefined, 30])('without a choice (%p) Tab still reaches the first', (value) => {
  const [first, second] = radiosOf({ value })
  expect(first).toContain('aria-checked="false" tabindex="0"')
  expect(second).toContain('aria-checked="false" tabindex="-1"')
})
