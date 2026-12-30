import { describe, expect, test } from 'bun:test'
import { join } from 'node:path'

type Rgb = [number, number, number]
type Tokens = Record<string, string>

const TEXT_FLOOR = 4.5
/** WCAG's floor for a graphic that means something: a ring, a bar. */
const MARK_FLOOR = 3
const TEXT = ['foreground', 'body', 'muted-foreground', 'faint']
const MARKS = ['severity-error', 'severity-warning', 'severity-resolved', 'severity-info']
const PLAIN_GROUNDS = ['background', 'canvas', 'card', 'popover', 'surface-subtle', 'muted']
const TINTS = [
  ['background', 'surface-hover'],
  ['background', 'surface-selected'],
  ['popover', 'surface-selected'],
  ['canvas', 'sidebar-accent'],
] as const

const css = await Bun.file(join(import.meta.dir, '../src/styles/tokens.css')).text()

const tokensOf = (selector: string): Tokens => {
  const start = css.indexOf(`\n${selector} {`)
  const block = css.slice(start, css.indexOf('\n}', start))
  return Object.fromEntries(
    [...block.matchAll(/--([\w-]+): ([^;]+);/g)].map(([, name = '', value = '']) => [name, value]),
  )
}

const rgb = (hex = ''): Rgb => {
  const channel = (at: number) => Number.parseInt(hex.slice(at, at + 2), 16)
  return [channel(1), channel(3), channel(5)]
}

const luminance = (color: Rgb): number => {
  const [r, g, b] = color.map((value) => {
    const channel = value / 255
    return channel <= 0.03928 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4
  }) as Rgb
  return 0.2126 * r + 0.7152 * g + 0.0722 * b
}

const contrast = (a: Rgb, b: Rgb): number => {
  const [low = 0, high = 0] = [luminance(a), luminance(b)].sort((x, y) => x - y)
  return (high + 0.05) / (low + 0.05)
}

/** The tinted surfaces are `color-mix(… var(--foreground) N%, transparent)` over a ground. */
const tinted = (tokens: Tokens, ground: string, tint: string): Rgb => {
  const alpha = Number(/([\d.]+)%/.exec(tokens[tint] ?? '')?.[1]) / 100
  const ink = rgb(tokens.foreground)
  return rgb(tokens[ground]).map((value, at) => (ink[at] ?? 0) * alpha + value * (1 - alpha)) as Rgb
}

const light = tokensOf('.light')
const themes = { light, dark: { ...light, ...tokensOf('.dark') } }

describe.each(Object.entries(themes))('%s tokens', (_, tokens) => {
  const grounds: [string, Rgb][] = [
    ...PLAIN_GROUNDS.map((ground): [string, Rgb] => [ground, rgb(tokens[ground])]),
    ...TINTS.map(([ground, tint]): [string, Rgb] => [
      `${ground} + ${tint}`,
      tinted(tokens, ground, tint),
    ]),
  ]
  const failing = (names: string[], floor: number) =>
    names.flatMap((name) =>
      grounds
        .map(([ground, color]) => ({ ground, ratio: contrast(rgb(tokens[name]), color) }))
        .filter(({ ratio }) => !(ratio >= floor))
        .map(({ ground, ratio }) => `${name} on ${ground}: ${ratio.toFixed(2)}`),
    )

  test('every grey reads on every ground', () => {
    expect(failing(TEXT, TEXT_FLOOR)).toEqual([])
  })

  test('a ring or a bar stands out from every ground', () => {
    expect(failing(MARKS, MARK_FLOOR)).toEqual([])
  })
})
