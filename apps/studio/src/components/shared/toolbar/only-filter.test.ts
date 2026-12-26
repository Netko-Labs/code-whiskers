import { expect, test } from 'bun:test'
import { readSources } from '@/shared/read-sources'

/** What narrows a list beside its scope and its search. */
const FILTERS = /<(?:FilterToggle|FilterMenu|FacetMenu|EnvironmentPicker|RangePicker|SortMenu)\b/g

test('the one filter of a list stands beside its scope on a phone, not on a line of its own', async () => {
  const toolbars = await readSources('components/console', { files: '**/*-toolbar.tsx' })
  const alone = toolbars.filter(
    ({ text }) => text.includes('<FilterToggle') && text.match(FILTERS)?.length === 1,
  )
  expect(alone.length).toBeGreaterThan(2)
  expect(alone.filter(({ text }) => !/\bisOnly\b/.test(text)).map(({ path }) => path)).toEqual([])
})
