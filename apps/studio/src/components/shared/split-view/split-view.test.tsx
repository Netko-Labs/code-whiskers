import { expect, test } from 'bun:test'
import { renderToStaticMarkup } from 'react-dom/server'
import { SplitView } from './split-view'

const listStyle = (html: string) => html.match(/id="split-list" style="([^"]*)"/)?.[1]

test('the page from the server has the list at its width, so nothing jumps once it is alive', () => {
  const beside = renderToStaticMarkup(<SplitView list="Rows" detail="One of them" />)
  expect(listStyle(beside)).toContain('flex-basis:42%')
  const alone = renderToStaticMarkup(<SplitView list="Rows" detail={null} />)
  expect(listStyle(alone)).toContain('flex-basis:100%')
})
