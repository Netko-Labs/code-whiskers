import { expect, test } from 'bun:test'
import { renderToStaticMarkup } from 'react-dom/server'
import { Page } from '@/components/shared/page'
import { getRouter } from './router'

test('the router knows the box every page scrolls in, so another list starts at its first row', () => {
  const [box] = renderToStaticMarkup(<Page>rows</Page>).match(/data-scroll[^ ]+/) ?? []
  expect(getRouter().options.scrollToTopSelectors).toEqual([`[${box}]`])
})
