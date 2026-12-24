import { describe, expect, test } from 'bun:test'
import { renderToStaticMarkup } from 'react-dom/server'
import { DataListFooter } from './data-list-footer'
import type { ListMore } from './lib'

const footer = (more: Partial<ListMore> = {}) =>
  renderToStaticMarkup(
    <DataListFooter more={{ noun: 'issues', onMore: () => undefined, ...more }}>
      100 of 214 issues
    </DataListFooter>,
  )

describe('the end of a list', () => {
  test('says how much is on screen and offers the rest', () => {
    expect(footer()).toContain('100 of 214 issues')
    expect(footer()).toContain('Load more')
    expect(footer({ label: 'Load older lines' })).toContain('Load older lines')
  })

  test('names what did not load, and asks for it again in the same place', () => {
    const failed = footer({ isError: true })
    expect(failed).toContain('The next issues did not load.')
    expect(failed).toContain('Try again')
    expect(failed).not.toContain('Load more')
  })

  test('while it asks again it no longer says that it failed', () => {
    const again = footer({ isError: true, isLoading: true })
    expect(again).toContain('100 of 214 issues')
    expect(again).toContain('aria-disabled="true"')
    expect(again).not.toContain('did not load')
  })

  test('has no button once everything is on screen', () => {
    const whole = renderToStaticMarkup(
      <DataListFooter more={false}>One row per error.</DataListFooter>,
    )
    expect(whole).toContain('One row per error.')
    expect(whole).not.toContain('<button')
  })
})
