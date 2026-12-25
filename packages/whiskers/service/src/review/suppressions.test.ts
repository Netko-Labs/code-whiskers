import { afterEach, describe, expect, mock, spyOn, test } from 'bun:test'
import * as studio from '../shared/studio/studio-client'
import { readSuppressions } from './suppressions'

type Page = { titles: string[]; headers?: Record<string, string> } | 'silent'

const dismissal = (title: string) => ({
  itemKind: 'finding',
  itemRef: `src/cart.ts:${title}`,
  status: 'dismissed',
  note: null,
})

/** Studio, answering the first question with '' and the others by the cursor they name. */
function studioSays(pages: Record<string, Page>) {
  return spyOn(studio, 'readFromStudio').mockImplementation((async (
    _path: string,
    { after = '' }: Record<string, string>,
  ) => {
    const page = pages[after]
    if (!page || page === 'silent') return { value: [], headers: new Headers(), isKnown: false }
    return {
      value: page.titles.map(dismissal),
      headers: new Headers(page.headers),
      isKnown: true,
    }
  }) as unknown as typeof studio.readFromStudio)
}
const more = (next: string) => ({
  'x-suppressions-next': next,
  'x-suppressions-truncated': 'true',
})

afterEach(() => mock.restore())

describe('what a repository dismissed', () => {
  test('is read to its end', async () => {
    const asked = studioSays({
      '': { titles: ['Newest'], headers: more('p2') },
      p2: { titles: ['Older'], headers: more('p3') },
      p3: { titles: ['Oldest'] },
    })
    expect(await readSuppressions('acme/shop')).toEqual({
      suppressions: ['Newest', 'Older', 'Oldest'].map(dismissal),
      isWhole: true,
    })
    expect(asked).toHaveBeenCalledTimes(3)
  })

  test('is not known when studio goes silent in the middle', async () => {
    studioSays({ '': { titles: ['Newest'], headers: more('p2') }, p2: 'silent' })
    expect(await readSuppressions('acme/shop')).toBeNull()
  })

  test('is known to be cut when an older studio cannot be asked for the rest', async () => {
    const headers = { 'x-suppressions-truncated': 'true' }
    studioSays({ '': { titles: ['Newest'], headers } })
    expect(await readSuppressions('acme/shop')).toEqual({
      suppressions: [dismissal('Newest')],
      isWhole: false,
    })
  })

  test('is cut rather than read for ever', async () => {
    const asked = studioSays({
      '': { titles: ['One'], headers: more('again') },
      again: { titles: ['One'], headers: more('again') },
    })
    expect((await readSuppressions('acme/shop'))?.isWhole).toBe(false)
    expect(asked.mock.calls.length).toBeLessThan(100)
  })
})
