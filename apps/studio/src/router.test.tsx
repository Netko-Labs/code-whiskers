import { expect, test } from 'bun:test'
import { renderToStaticMarkup } from 'react-dom/server'
import { Page } from '@/components/shared/page'
import { getRouter } from './router'

test('the router knows the box every page scrolls in, so another list starts at its first row', () => {
  const [box] = renderToStaticMarkup(<Page>rows</Page>).match(/data-scroll[^ ]+/) ?? []
  expect(getRouter().options.scrollToTopSelectors).toEqual([`[${box}]`])
})

test.each([
  'components/console/overview/overview-timeline/overview-range-picker.tsx',
  'components/console/projects/project-setup/lib/hooks/use-setup-platform.ts',
  'components/console/shared/saved-view/lib/hooks/use-saved-view.ts',
  'components/console/telemetry/logs-explorer/lib/hooks/use-logs-explorer.ts',
  'components/console/telemetry/trace-detail/lib/hooks/use-span-selection.ts',
  'routes/console/issues.$issueId.tsx',
])('a choice made further down a page leaves the reader there: %s', async (file) => {
  const source = await Bun.file(new URL(file, import.meta.url)).text()
  expect(source).toMatch(/resetScroll(: |=\{)false/)
})
