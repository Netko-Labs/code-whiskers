import { describe, expect, test } from 'bun:test'
import { fitText, markdownSections, named, shareByNeed } from './utils'

describe('shareByNeed', () => {
  test('a short text takes what it needs and hands the rest on', () => {
    expect(shareByNeed([100, 9_000, 9_000], 10_000)).toEqual([100, 4_950, 4_950])
    expect(shareByNeed([20, 30], 1_000)).toEqual([20, 30])
    expect(shareByNeed([], 1_000)).toEqual([])
  })
})

describe('markdownSections', () => {
  test('cuts at headings, and not at a comment in a code block', () => {
    const text = 'Intro\n# One\na\n```sh\n# not a heading\n```\n## Two ##\nb'
    expect(markdownSections(text)).toEqual([
      { title: '', text: 'Intro' },
      { title: 'One', text: '# One\na\n```sh\n# not a heading\n```' },
      { title: 'Two', text: '## Two ##\nb' },
    ])
  })

  test('a heading as long as a whole comment is cut at once', () => {
    const line = `# ${'#'.repeat(64_000)}x`
    const from = performance.now()
    expect(markdownSections(`${line}\nb`)).toEqual([{ title: '', text: `${line}\nb` }])
    expect(performance.now() - from).toBeLessThan(500)
  })
})

describe('named', () => {
  test('names the first of many, and counts the rest', () => {
    expect(named(['', 'One'])).toBe('the beginning, “One”')
    expect(named(['One', 'Two', 'Three', 'Four', 'Five'])).toBe('“One”, “Two”, “Three” and 2 more')
  })
})

describe('fitText', () => {
  const part = (title: string, chars: number, words = 'Plain words here.\n') =>
    `# ${title}\n${words.repeat(Math.ceil(chars / words.length))}`

  test('a text that fits is left alone', () => {
    expect(fitText('# One\nshort', 1_000, [])).toEqual({ text: '# One\nshort', left: [] })
  })

  test('sections keep their order, with a mark where one is missing and its name at the end', () => {
    const text = [part('One', 700), part('Two', 700), part('Three', 700, 'See cart.ts here.\n')]
    const fitted = fitText(text.join('\n'), 1_700, ['src/cart.ts'])
    expect(fitted.left).toEqual(['Two'])
    expect(fitted.text.split('\n').filter((line) => /^[#[]/.test(line))).toEqual([
      '# One',
      '[…]',
      '# Three',
      '[Left out for want of room: “Two”]',
    ])
  })

  test('one section longer than the room is cut at a line, and named as cut', () => {
    const fitted = fitText(part('Everything', 5_000), 1_000, [])
    expect(fitted.left).toEqual(['Everything'])
    expect(fitted.text).toEndWith('Plain words here.\n[…]')
    expect(fitted.text.length).toBeWithin(600, 1_001)
  })

  test.each([
    ['tiny', () => '# a\n'.repeat(16_000)],
    ['long', () => `# ${'word '.repeat(12)}\n`.repeat(2_000)],
    [
      'every other one missing',
      () =>
        Array.from({ length: 4_000 }, (_, at) =>
          at % 2 ? `# cart ${at}\n` : part(`${at}`, 40),
        ).join(''),
    ],
  ])('names of sections take no room that the text does not have: %s', (_, text) => {
    const fitted = fitText(text(), 6_000, ['src/cart.ts'])
    expect(fitted.text.length).toBeWithin(2_500, 6_001)
    expect(fitted.text).toMatch(/\n\[Left out for want of room: .+ and [\d,]+ more\]$/)
    expect(fitted.left.length).toBeGreaterThan(1_000)
  })
})
