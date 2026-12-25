import { expect, test } from 'bun:test'
import { renderToStaticMarkup } from 'react-dom/server'
import { facts } from '../review-fixtures'
import type { LoopFacts } from '../review-model'
import { LoopGauge } from './loop-gauge'

const draw = (extra: Partial<LoopFacts>) => renderToStaticMarkup(<LoopGauge facts={facts(extra)} />)

test('what is dealt with is drawn and counted, and closes when it is ready to merge', () => {
  expect(draw({ toFix: 2, raised: 3 })).toContain('1/3')
  const ready = draw({ standing: 'mergeable', toFix: 0, raised: 3 })
  expect(ready).toContain('Ready to merge: 3 of 3 findings settled')
  expect(ready).not.toContain('3/3')
})

test('with nothing raised there is no share to draw, so the ring says the state', () => {
  const failed = draw({ standing: 'failed', toFix: 0, raised: 0, settled: null })
  expect(failed).toContain('aria-label="Review failed"')
  expect(failed).not.toContain('<mask')
})

test('with nothing settled yet the whole ring still has the color of its state', () => {
  const blocked = draw({ standing: 'blocked', toFix: 6, critical: 2, raised: 6 })
  expect(blocked).toContain('0/6')
  expect(blocked).toContain('text-severity-error')
  expect(blocked.match(/<path[^>]*fill="currentColor"/g)).toHaveLength(2)
  expect(blocked).toContain('opacity-50')
  expect(draw({ standing: 'blocked', toFix: 5, critical: 2, raised: 6 })).toContain('opacity-25')
})
