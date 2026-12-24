import { describe, expect, test } from 'bun:test'
import { renderToStaticMarkup } from 'react-dom/server'
import type { Fact } from '../lib'
import { FactRows } from './fact-rows'

const rows = (facts: Fact[]) => renderToStaticMarkup(<FactRows facts={facts} />)
const flags = (count: number): Fact[] =>
  Array.from({ length: count }, (_, index) => ({ label: `flag_${index}`, value: 'true' }))
const shownIn = (html: string) => html.match(/<dt/g)?.length ?? 0

describe('FactRows', () => {
  test('a group of sixty shows its first rows and says how many more there are', () => {
    expect(shownIn(rows(flags(60)))).toBe(12)
    expect(rows(flags(60))).toContain('Show 48 more')
  })

  test('nothing folds to hide a single row', () => {
    expect(shownIn(rows(flags(13)))).toBe(13)
    expect(rows(flags(13))).not.toContain('Show')
  })

  test('a value that would push the rest off the screen starts folded, whole in the page', () => {
    const body = JSON.stringify(Array.from({ length: 80 }, (_, sku) => ({ sku })))
    expect(rows([{ label: 'lines', value: body }])).toContain('Show all of it')
    expect(rows([{ label: 'cart', value: 'cart_81' }])).not.toContain('Show all of it')
  })
})
