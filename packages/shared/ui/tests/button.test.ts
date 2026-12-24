import { describe, expect, test } from 'bun:test'
import { buttonVariants } from '../src/components/button'

const SIZES = ['xs', 'sm', 'default', 'lg', 'icon-xs', 'icon-sm', 'icon', 'icon-lg'] as const

test('a link dressed as a button keeps its variant’s border, size and text', () => {
  const classes = buttonVariants({ variant: 'outline', size: 'xs' }).split(' ')
  expect(classes).toContain('border-border')
  expect(classes).not.toContain('border-transparent')
  expect(classes).toContain('text-2xs')
  expect(classes).not.toContain('text-ui')
})

test('the primary button answers a pointer whether it is a button or a link', () => {
  const classes = buttonVariants().split(' ')
  expect(classes).toContain('hover:bg-primary/85')
  expect(classes.filter((name) => name.startsWith('[a]'))).toEqual([])
})

describe('for a finger', () => {
  test.each(SIZES)('a %s button is taller than for a pointer', (size) => {
    const classes = buttonVariants({ size }).split(' ')
    const grows = (name: string) =>
      /^(h|size)-control(-xs|-sm)?$/.test(name) || /^pointer-coarse:(h|size)-/.test(name)
    expect(classes.filter(grows)).toHaveLength(1)
  })
})
