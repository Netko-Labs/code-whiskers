import { describe, expect, test } from 'bun:test'
import type { StackLayer, WhiskersPull } from '@/integrations/whiskers'
import { proseOf, renderPage } from '@/shared/render-page'
import { pull } from '../review-fixtures'
import { StackPlace } from '.'

const BELOW: StackLayer = { number: 41, title: 'Count money in cents', reviewId: 'r-41' }
const ABOVE: StackLayer = { number: 45, title: 'Refund a part', reviewId: null }

async function place(extra: Partial<WhiskersPull>) {
  const html = await renderPage(<StackPlace pull={pull(extra)} />)
  return { html, words: proseOf(html) }
}

describe('a layer of a stack', () => {
  test('says which one it is, and leads to the ones beside it', async () => {
    const { html, words } = await place({
      stackNumber: 119,
      stackPosition: 3,
      layerBelow: BELOW,
      layerAbove: ABOVE,
    })
    expect(words).toBe('Layer 3 of stack #119 #41 below #45 above')
    expect(html).toContain('href="/console/reviews/r-41"')
    expect(html).toContain('title="Count money in cents"')
    // Nobody reviewed it, so it has no page here.
    expect(html).toContain('href="https://github.com/Acme/web/pull/45"')
  })

  test('at either end only leads the other way', async () => {
    const lowest = await place({ stackNumber: 119, stackPosition: 1, layerAbove: ABOVE })
    expect(lowest.words).toBe('Layer 1 of stack #119 #45 above')
    const highest = await place({ stackNumber: 119, stackPosition: 4, layerBelow: BELOW })
    expect(highest.words).toBe('Layer 4 of stack #119 #41 below')
  })

  test('without a place says which stack', async () => {
    expect((await place({ stackNumber: 119, stackPosition: null })).words).toBe('In stack #119')
  })
})

test('a pull request that stands alone, or an older worker, has nothing to say', async () => {
  expect((await place({ stackNumber: null, stackPosition: null })).html).toBe('')
  expect((await place({})).html).toBe('')
})
