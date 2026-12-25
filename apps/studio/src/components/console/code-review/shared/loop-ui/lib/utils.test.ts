import { describe, expect, test } from 'bun:test'
import { facts } from '../../review-fixtures'
import { gaugeOf } from './utils'

describe('the gauge of a pull request', () => {
  test('fills with what no longer holds the merge', () => {
    const gauge = gaugeOf(facts({ standing: 'needs_changes', toFix: 2, raised: 5 }))
    expect(gauge).toMatchObject({ value: 0.6, figure: '3/5', isClosed: false })
    expect(gauge.label).toEndWith('3 of 5 findings settled')
  })

  test('closes with the verdict, not with the last fix', () => {
    const unread = gaugeOf(facts({ standing: 'needs_human', toFix: 0, raised: 4 }))
    expect(unread.isClosed).toBe(false)
    expect(unread.value).toBeLessThan(1)
    expect(gaugeOf(facts({ standing: 'mergeable', toFix: 0, raised: 4 })).value).toBe(1)
  })

  test('stays open on what was merged with findings left', () => {
    const left = gaugeOf(facts({ standing: 'merged', toFix: 1, raised: 4 }))
    expect(left).toMatchObject({ value: 0.75, isClosed: false, figure: '3/4' })
    expect(gaugeOf(facts({ standing: 'merged', toFix: 0, raised: 4 })).isClosed).toBe(true)
  })

  test('has no figure while nothing ever held the merge', () => {
    const first = gaugeOf(facts({ standing: 'reading', toFix: 0, raised: 0 }))
    expect(first).toMatchObject({ value: 0, figure: null })
    expect(first.label).toBe('Reviewing')
  })
})
