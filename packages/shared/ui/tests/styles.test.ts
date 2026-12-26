import { beforeAll, describe, expect, test } from 'bun:test'
import { dirname, join } from 'node:path'
import { compile } from 'tailwindcss'

const PACKAGE = join(import.meta.dir, '..')
const STYLES = join(PACKAGE, 'src/styles')
const VENDOR_SHEETS = {
  tailwindcss: 'node_modules/tailwindcss/index.css',
  'tw-animate-css': 'node_modules/tw-animate-css/dist/tw-animate.css',
  'shadcn/tailwind.css': 'node_modules/shadcn/dist/tailwind.css',
} as const
const REDUCED_MOTION = /prefers-reduced-motion: reduce|data-motion="reduce"/

const read = (path: string): Promise<string> => Bun.file(path).text()

const pathOf = (id: string, base: string): string => {
  const vendor = Object.entries(VENDOR_SHEETS).find(([name]) => name === id)
  return vendor ? join(PACKAGE, vendor[1]) : join(base, id)
}

const loadStylesheet = async (id: string, base: string) => {
  if (id.startsWith('@fontsource')) return { path: id, base, content: '' }
  const path = pathOf(id, base)
  return { path, base: dirname(path), content: await read(path) }
}

const buildUtilities = async (candidates: string[]): Promise<string> => {
  const sheet = await compile(await read(join(STYLES, 'globals.css')), {
    base: STYLES,
    loadStylesheet,
  })
  return sheet.build(candidates)
}

const namesIn = (css: string, rule: '@utility' | '@keyframes'): string[] =>
  [...css.matchAll(new RegExp(`${rule}\\s+([\\w*-]+)\\s*\\{`, 'g'))].flatMap((match) =>
    match[1] ? [match[1]] : [],
  )

describe('the stylesheet', () => {
  let motion = ''
  let vendor = ''

  beforeAll(async () => {
    motion = await read(join(STYLES, 'motion.css'))
    vendor = (
      await Promise.all(Object.values(VENDOR_SHEETS).map((path) => read(join(PACKAGE, path))))
    ).join('\n')
  })

  test.each(['@utility', '@keyframes'] as const)(
    'no %s of ours carries a name an imported stylesheet already uses',
    (rule) => {
      const ours = namesIn(motion, rule)
      const theirs = new Set(namesIn(vendor, rule))
      expect(ours.length).toBeGreaterThan(5)
      expect(theirs.size).toBeGreaterThan(3)
      expect(ours.filter((name) => theirs.has(name))).toEqual([])
    },
  )

  test('a placeholder is a filled surface, not clipped text', async () => {
    const css = await buildUtilities(['skeleton'])
    const rule = css.slice(css.indexOf('.skeleton {'), css.indexOf('}', css.indexOf('.skeleton {')))
    expect(rule).toContain('background-image: linear-gradient')
    expect(css).not.toContain('background-clip: text')
  })

  test('an overlay still scales and slides in, not only out', async () => {
    const css = await buildUtilities(['animate-in', 'animate-out', 'animate-enter'])
    for (const name of ['enter', 'exit']) {
      const frames = css.slice(css.lastIndexOf(`@keyframes ${name} {`))
      expect(frames.slice(0, frames.indexOf('}'))).toContain(`--tw-${name}-scale`)
    }
  })

  test('a finger gets controls of 32px and up, and the same text link answers around its line', async () => {
    const tokens = await read(join(STYLES, 'tokens.css'))
    const heightsIn = (css: string) =>
      Object.fromEntries(
        [...css.matchAll(/--(control[\w-]*): (\d+)px/g)].map(([, name, px]) => [name, Number(px)]),
      )
    const [fine = '', coarse = ''] = tokens.split('@media (pointer: coarse) {')
    const under = heightsIn(coarse)
    expect(under).toHaveProperty('control-sm')
    expect(Object.keys(under)).toEqual(Object.keys(heightsIn(fine)))
    for (const [name, height] of Object.entries(heightsIn(fine))) {
      expect(under[name]).toBeGreaterThanOrEqual(Math.max(32, height + 8))
    }
    const css = await buildUtilities(['tap-area', 'h-control-sm'])
    expect(css).toContain('height: var(--control-sm)')
    expect(css.slice(css.indexOf('.tap-area'))).toContain('(pointer: coarse)')
  })

  test('what scrolls to a control brings its ring along, unless the control says how far', async () => {
    const css = await buildUtilities(['focus-ring'])
    const ring = css.slice(css.indexOf('.focus-ring {'))
    const px = (property: string) => Number(ring.match(new RegExp(`${property}: (\\d+)px`))?.[1])
    expect(px('scroll-margin')).toBe(px('outline') + px('outline-offset'))
    expect(ring).toContain(':where(&:focus-visible)')
  })

  test('both reduced-motion switches turn every animation off', () => {
    const tokens = [...motion.matchAll(/(--animate-[\w-]+): (?!none)/g)].map((match) => match[1])
    const switches = motion
      .split(/\n(?=@media|:root)/)
      .filter((block) => REDUCED_MOTION.test(block.split('{')[0] ?? ''))
      .filter((block) => block.includes('--animate-'))
    expect(tokens.length).toBeGreaterThan(5)
    expect(switches).toHaveLength(2)
    for (const block of switches) {
      for (const token of tokens) expect(block).toContain(`${token}: none`)
    }
    expect(motion.match(/animate-in"\][^{]*\{\s*animation-duration: 0s/g)).toHaveLength(2)
  })
})
