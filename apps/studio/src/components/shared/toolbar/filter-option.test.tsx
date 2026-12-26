import { expect, test } from 'bun:test'
import { renderToStaticMarkup } from 'react-dom/server'
import { FilterOption } from './filter-option'

test('a shortened option keeps the whole name in its title', () => {
  const option = { label: 'abcdef1', title: `abcdef1${'2'.repeat(33)}` }
  const html = renderToStaticMarkup(<FilterOption {...option} />)
  expect(html).toContain(`title="${option.title}"`)
  expect(html).toContain('>abcdef1<')
})
