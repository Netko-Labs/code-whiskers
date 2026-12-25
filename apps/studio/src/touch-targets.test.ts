import { describe, expect, test } from 'bun:test'
import { buttonVariants } from '@code-whiskers/ui/components/button'
import { INLINE_LINK } from '@/components/shared/text-link'
import { SEGMENT } from '@/components/shared/toolbar'
import { readSources } from '@/shared/read-sources'

const TOKENS = `${import.meta.dir}/../../../packages/shared/ui/src/styles/tokens.css`

/** The classes of something pressable, wherever they are written. */
const PRESSABLE = /(['"`])((?:(?!\1)[^\\\n]|\\.)*?focus-ring(?:(?!\1)[^\\\n]|\\.)*?)\1/g
/** A height under 40px, in whichever unit. */
const SMALL = /(?<![\w:/-])(?:h|size)-(?:control-xs|control-sm|\d(?:\.5)?|\[[1-3]?\dpx\])(?![\w.])/
const HAS_ROOM = /(?<![\w-])tap-area(?![\w-])|pointer-coarse:h-(?:control|1\d)(?![\w.-])/
const hasClass = (classes: string, name: string) => classes.split(' ').includes(name)
/** The ring stands around words that have no box of their own: they are as high as their line. */
const isBare = (classes: string) =>
  hasClass(classes, 'focus-ring') &&
  hasClass(classes, 'rounded-sm') &&
  !/(?<![\w-])(?:min-h|h|size|p|py)-/.test(classes)
/** The arrow keys are for a chart's axis, a finger presses the chart itself. */
const AXIS = /-(?:axis|moment)\.tsx$/

describe('under a finger', () => {
  test('what is drawn lower answers on 40px all the same', async () => {
    const pressable = (await readSources('components'))
      .filter(({ path }) => !AXIS.test(path))
      .flatMap(({ path, text }) =>
        [...text.matchAll(PRESSABLE)].map(([, , classes = '']) => ({ path, classes })),
      )
    const low = pressable.filter(
      // Inside a sentence a link stays as high as the sentence.
      ({ classes }) => SMALL.test(classes) || (isBare(classes) && classes !== INLINE_LINK),
    )
    expect(low).not.toEqual([])
    expect(low.filter(({ classes }) => !HAS_ROOM.test(classes))).toEqual([])
  })

  test('so does every button, at any size', () => {
    for (const size of ['xs', 'sm', 'icon-xs', 'icon-sm'] as const) {
      expect(buttonVariants({ size })).toMatch(HAS_ROOM)
    }
  })

  test('and a choice of one short word is as wide', () => {
    expect(SEGMENT).toContain('pointer-coarse:min-w-10')
  })

  test('no row is lower than that', async () => {
    const [, coarse = ''] = (await Bun.file(TOKENS).text()).split(
      '@media (pointer: coarse) {\n  :root',
    )
    for (const name of ['--row', '--row-compact', '--control']) {
      const height = coarse.match(new RegExp(`${name}: (\\d+)px`))?.[1]
      expect(`${name}: ${Number(height) >= 40}`).toBe(`${name}: true`)
    }
  })
})
