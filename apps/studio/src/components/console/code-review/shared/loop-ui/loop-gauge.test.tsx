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
